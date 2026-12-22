import test from 'node:test';
import assert from 'node:assert/strict';
import {COMMODITIES, DOCK_LOCATION_IDS, LOCATIONS, commodityIds} from '../../src/game/data.js';
import {bestKnownTradeRoute, buyCommodity, currentProfitableRoutes, liveBid, marketLists, quoteCommodityTrade,
    recordMarketVisit, sellCommodity, tickEconomy} from '../../src/game/economy.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {equipmentAction, specialEquipmentOffers} from '../../src/game/equipmentInventory.js';
import {BASE_OUTFIT_ITEMS, quoteOutfitting, shopEquipmentStock} from '../../src/game/outfitting.js';
import {nextMeaningfulUpgrade} from '../../src/game/careerMetrics.js';
import {GameUI} from '../../src/game/ui.js';
import {t} from '../../src/game/i18n.js';
import {tutorialFixture} from '../helpers/tutorial.mjs';

const fresh = () => createNewSave(718,{tutorial:false});
const dock = (save,id) => Object.assign(save.player,{dockedAt:id, systemId:LOCATIONS[id].systemId, credits:1e6});

test('each dock pays its live bid for all legal goods, without opening unlisted purchases', () => {
    const save = fresh();
    for (const id of DOCK_LOCATION_IDS) {
        const player = dock(save,id);
        assert.deepEqual(Object.keys(save.world.market[id]),commodityIds);
        for (const good of commodityIds.filter(g => COMMODITIES[g].legal)) {
            player.cargo[good] = 1;
            const bid = liveBid(save.world,id,good);
            assert.equal(sellCommodity(save,id,good,1).total,bid);
            const before = player.credits;
            const buy = buyCommodity(save,id,good,1);
            if (marketLists(id,good)) assert.ok(buy.ok, id+' '+good);
            else {
                assert.equal(buy.reason,'unlisted');
                assert.equal(player.credits,before);
                assert.equal(player.cargo[good],0);
            }
            player.cargo[good] = 0;
        }
    }
});

test('the market, intel and trade tips distinguish selling here from buying here', () => {
    const save = fresh(), id = 'gatehouse-twelve', good = 'luxuries';
    const player = dock(save,id);
    const ui = Object.assign(Object.create(GameUI.prototype),{save,dockLocation:id});
    save.world.market[id][good].lastPrice = 1;
    recordMarketVisit(save,'helix');
    assert.equal(bestKnownTradeRoute(save,id,good),undefined);
    assert.ok(currentProfitableRoutes(save,id,Number.MAX_SAFE_INTEGER).every(route=>marketLists(id,route.commodityId)));
    assert.ok(ui.barTradeRoutes().every(route=>marketLists(id,route.commodityId)));
    assert.ok(ui.marketTipPrices({port:id,goods:{[good]:-.25}}).includes(t('Not stocked here')));
    assert.doesNotMatch(ui.renderCommodityExchange(),/data-commodity-id="luxuries"/);
    player.cargo[good] = 3;
    ui.marketCommodityId = good;
    const markup = ui.renderCommodityExchange();
    assert.doesNotMatch(markup,/data-trade="buy:luxuries:/);
    assert.match(markup,/data-market-qty="sell" aria-pressed="true"/);
    assert.match(markup,/data-trade="sell:luxuries:3" >/);
    assert.doesNotMatch(markup,/class="best-known-route"/);
    assert.ok(markup.includes(t('Not stocked here')));
    assert.equal(sellCommodity(save,id,good,3).quantity,3);
    assert.doesNotMatch(ui.renderCommodityExchange(),/data-commodity-id="luxuries"/);
    assert.ok(quoteCommodityTrade(save,id,'arms','den-buy').ok);
    assert.equal(quoteCommodityTrade(save,id,'luxuries','den-buy').ok,false);
});

test('the guided order survives a reload between Helix and Rin at Vesper', () => {
    const {save,session} = tutorialFixture('buy-supplies');
    const order = session.trade('buy','food',999);
    assert.equal(order.unitPrice,80);
    const restored = tutorialFixture('sell-supplies',hydrateSave(JSON.parse(JSON.stringify(save))));
    restored.save.player.dockedAt = 'vesper';
    const receipt = restored.session.trade('sell','food',999);
    assert.equal(receipt.total,175 * order.quantity);
    assert.equal(restored.quest.stepId,'fit-upgrade');
});

test('legacy careers retain warehouses, cargo and local and remote storage when three markets open', () => {
    const save = fresh(), player = dock(save,'helix');
    const remote = equipmentAction(player,'buy',{baseId:'pulse-cannon'});
    const carry = equipmentAction(player,'buy',{baseId:'gauss-cannon'});
    assert.ok(equipmentAction(player,'carry',{id:carry.id}).ok);
    const local = equipmentAction(player,'buy',{baseId:'radar-mk2'});
    const key = 'aperture-exchange';
    save.world.market[key].luxuries.supply = 143;
    save.world.market[key].luxuries.demand = 26;
    for (const id of ['shepherd','cairn','gatehouse-twelve']) delete save.world.market[id];
    const restored = hydrateSave(JSON.parse(JSON.stringify(save)));
    const {world, player:p} = restored;
    for (const id of DOCK_LOCATION_IDS) assert.deepEqual(Object.keys(world.market[id]),commodityIds);
    assert.equal(world.market[key].luxuries.supply,143);
    assert.equal(world.market[key].luxuries.demand,26);
    assert.deepEqual(Object.keys(p.inventory.items).sort(),Object.keys(player.inventory.items).sort());
    assert.equal(p.inventory.items[remote.id].location.stationId,'helix');
    assert.equal(p.inventory.items[carry.id].location.kind,'cargo');
    assert.equal(p.inventory.items[local.id].location.stationId,p.dockedAt);
    dock(restored,'shepherd');
    assert.equal(equipmentAction(p,'install',{id:remote.id,mountId:'wayfarer-gun-0'}).ok,false);
    assert.ok(equipmentAction(p,'install',{id:carry.id,mountId:'wayfarer-gun-0'}).ok);
    assert.ok(equipmentAction(p,'remove',{id:carry.id}).ok);
    assert.equal(p.inventory.items[carry.id].location.stationId,'shepherd');
    assert.ok(equipmentAction(p,'install',{id:carry.id,mountId:'wayfarer-gun-1'}).ok);
    assert.ok(equipmentAction(p,'remove',{id:carry.id}).ok);
    assert.ok(equipmentAction(p,'sell',{id:carry.id}).ok);
    assert.equal(p.inventory.items[local.id].location.stationId,'helix');
    tickEconomy(world,45);
});

test('outpost purchases, upgrade tips and staged fits share stock and enforce the dealer closure', () => {
    const save = fresh(), id = 'shepherd', p = dock(save,id), {world} = save;
    const stock = shopEquipmentStock(p,id,world);
    const absent = Object.values(BASE_OUTFIT_ITEMS).find(item=>item.category==='gun' && !stock.includes(item));
    const present = stock.find(item=>item.category==='gun');
    const upgrade = nextMeaningfulUpgrade(save);
    assert.ok(stock.some(base=>base.id===upgrade.id));
    const purchase = base => equipmentAction(p,'buy',{baseId:base.id,world});
    assert.equal(purchase(absent).ok,false);
    assert.equal(quoteOutfitting(p,p.shipId,undefined,{purchases:{[absent.id]:1},world}).code,'item-unavailable');
    const offer = specialEquipmentOffers(p,id,world)[0];
    assert.ok(equipmentAction(p,'buy',{...offer,world}).ok);
    assert.equal(equipmentAction(p,'buy',{...offer,world}).ok,false);
    assert.ok(purchase(present).ok);
    p.reputation[LOCATIONS[id].faction] = -30;
    assert.equal(purchase(present).ok,false);
    assert.deepEqual(shopEquipmentStock(p,id,world),[]);
    assert.deepEqual(specialEquipmentOffers(p,id,world),[]);
});
