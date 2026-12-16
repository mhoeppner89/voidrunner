import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../helpers/session.mjs';
import {LOCATIONS, SHIPS, dealerPrice} from '../../src/game/data.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {quoteShipTrade, commitShipTrade} from '../../src/game/shipTrade.js';
import {quoteOutfitting, commitOutfitting, OUTFIT_ITEMS} from '../../src/game/outfitting.js';
import {equipmentAction, equipmentSaleValue, specialEquipmentOffers} from '../../src/game/equipmentInventory.js';
import {beginSortie, markSortieDocked} from '../../src/game/careerMetrics.js';
import {buyCommodity, sellCommodity} from '../../src/game/economy.js';
import {acceptMission, completeMissionsAtDock, completeBountyMission, refreshMissionOffers, warrantReward, missionBriefing} from '../../src/game/missions.js';
import {setLanguage} from '../../src/game/i18n.js';
import {GameUI} from '../../src/game/ui.js';

function career(port = 'helix') {
    const save = createNewSave(4242, {tutorial:false});
    Object.assign(save.player, {dockedAt:port, systemId:LOCATIONS[port].systemId, credits:3000000});
    return save;
}
const reload = save => hydrateSave(JSON.parse(JSON.stringify(save)));
const patrol = (save, port) => save.world.offers[port].find(m => m.factionPatrol);

test('each dealer checks the hull licence independently of local standing and stock', () => {
    const licences = {
        talon:['concord',0], mule:['concord',0], lancer:['concord',30], blade:['concord',30], vanguard:['concord',30],
        speedster:['alliance',0], legionary:['alliance',0], andromeda:['alliance',0], torsas:['alliance',0], astra:['alliance',30],
    };
    for (const [id, [faction, min]] of Object.entries(licences)) {
        const p = career().player;
        for (const yard of Object.values(LOCATIONS).filter(site => site.shipsForSale?.includes(id))) {
            p.dockedAt = yard.id;
            p.reputation[faction] = min - 1;
            assert.deepEqual(quoteShipTrade(p, id), {ok:false, code:'reputation-required', requiredFaction:faction, requiredReputation:min}, id);
            p.reputation[faction] = min;
            assert.ok(quoteShipTrade(p, id, {keepCurrent:true}).ok, id);
        }
    }
    for (const id of ['prospector','atlas','scrapper','demon']) {
        const p = career(Object.values(LOCATIONS).find(site => site.shipsForSale?.includes(id)).id).player;
        Object.assign(p.reputation, {concord:-10, alliance:-10});
        assert.ok(quoteShipTrade(p, id).ok, id);
        assert.equal(SHIPS[id].requiredFaction, undefined);
    }
    const p = career('injector-bank').player;
    Object.assign(p.reputation, {concord:30, alliance:0});
    assert.equal(quoteShipTrade(p, 'lancer', {keepCurrent:true}).amountDue, SHIPS.lancer.price);
    p.dockedAt = 'rook';
    assert.equal(quoteShipTrade(p, 'lancer').code, 'not-for-sale');
});

test('both shipyard messages use the licence faction in each language', () => {
    const s = fixture();
    s.save = career('injector-bank');
    const ui = Object.assign(Object.create(GameUI.prototype), {save:s.save, dockLocation:'injector-bank'});
    for (const [language, id, expected] of [['en','lancer','Concord standing 30 required'],['de','astra','Allianz-Ansehen 30 nötig']]) {
        setLanguage(language);
        assert.ok(ui.renderShipCard(id).includes(expected));
        let toast;
        s.ui.showToast = message => { toast = message; };
        assert.equal(s.buyShip(id).code, 'reputation-required');
        assert.equal(toast, expected);
    }
    setLanguage('en');
});

test('local discounts change only purchase prices and invalidate stale quotes', () => {
    const p = career().player;
    for (const [standing, percent] of [[-29,100],[29,100],[30,95],[59,95],[60,90],[100,90]]) {
        p.reputation.independents = standing;
        // Helix sells the Loki; the Hestia is parked, never traded in.
        const quote = quoteShipTrade(p, 'speedster');
        assert.equal(quote.amountDue, SHIPS.speedster.price * percent / 100);
        const draft = quoteOutfitting(p, p.shipId, p.outfitting.loadouts[p.shipId], {purchases:{'sustained-reactor':2}});
        assert.equal(draft.spent, 12000 * percent / 100);
        const buy = equipmentAction(p, 'buy', {baseId:'sustained-reactor'});
        assert.equal(buy.credit, -6000 * percent / 100);
        assert.equal(p.inventory.items[buy.id].purchasePrice, -buy.credit);
        assert.equal(equipmentAction(p, 'sell', {id:buy.id}).credit, 4200);
    }
    const hull = quoteShipTrade(p, 'speedster');
    const fit = quoteOutfitting(p, p.shipId, p.outfitting.loadouts[p.shipId], {purchases:{'sustained-reactor':1}});
    p.reputation.independents = 0;
    assert.equal(commitShipTrade(p, hull).code, 'stale-quote');
    assert.equal(commitOutfitting(p, fit).code, 'stale-quote');
});

test('discounted rotating stock still resells on list value after reloading', () => {
    let save = career('rook');
    save.player.reputation.concord = 60;
    let offer;
    for (let i=0; !offer && i<10; i++) {
        save.world.time = i * 1800;
        offer = specialEquipmentOffers(save.player, 'rook', save.world).find(o => o.baseId !== 'beam-emitter');
    }
    assert.ok(offer);
    const buy = equipmentAction(save.player, 'buy', {...offer, world:save.world});
    assert.ok(buy.ok);
    const list = OUTFIT_ITEMS[buy.id].price;
    assert.equal(-buy.credit, dealerPrice(save.player, list));
    save = reload(save);
    assert.equal(equipmentSaleValue(save.player, save.player.inventory.items[buy.id]), Math.floor(list * 70 / 100));
    assert.ok(equipmentAction(save.player, 'sell', {id:buy.id}).credit + buy.credit < 0);
});

test('hostile local dealers decline transactions while repair and ordnance remain open', () => {
    const s = fixture(), p = s.save.player;
    p.credits = 100000;
    const buy = equipmentAction(p, 'buy', {baseId:'sustained-reactor'});
    assert.ok(buy.ok);
    for (const value of [-30,-100]) {
        p.reputation.independents = value;
        const cash = p.credits;
        for (const service of ['repair','ordnance','market']) assert.ok(s.dockHasService(service));
        for (const service of ['outfitting','shipyard']) assert.ok(!s.dockHasService(service));
        assert.equal(quoteShipTrade(p, 'talon').code, 'service-unavailable');
        assert.equal(quoteOutfitting(p).code, 'service-unavailable');
        assert.equal(equipmentAction(p, 'buy', {baseId:'sustained-reactor'}).ok, false);
        assert.equal(equipmentAction(p, 'sell', {id:buy.id}).ok, false);
        assert.equal(s.tradeDrone('mining').ok, false);
        assert.equal(p.credits, cash);
    }
});

test('legacy political standing and already owned hulls survive changes of licence', () => {
    const save = career('league-yard'), p = save.player;
    p.reputation.alliance = 30;
    assert.ok(commitShipTrade(p, quoteShipTrade(p, 'astra', {keepCurrent:true})).ok);
    assert.ok(commitShipTrade(p, quoteShipTrade(p, 'wayfarer')).ok);
    delete p.reputation.alliance;
    p.reputation['frontier-league'] = 5;
    const loaded = reload(save).player;
    assert.equal(loaded.reputation.alliance, 5);
    assert.equal(quoteShipTrade(loaded, 'astra').amountDue, 0);
    assert.ok(commitShipTrade(loaded, quoteShipTrade(loaded, 'astra')).ok);
});

test('only net legal deliveries from another port earn supply standing, once across reloads', () => {
    let save = career('rook');
    beginSortie(save, 'helix');
    markSortieDocked(save, 'rook');
    const rep = save.player.reputation.concord;
    assert.ok(buyCommodity(save, 'rook', 'food', 10).ok);
    assert.ok(sellCommodity(save, 'rook', 'food', 10).ok);
    assert.equal(save.player.reputation.concord, rep);
    save.player.cargo.food = 20;
    assert.ok(sellCommodity(save, 'rook', 'food', 9).ok);
    assert.equal(save.player.reputation.concord, rep);
    save = reload(save);
    assert.ok(sellCommodity(save, 'rook', 'food', 1).ok);
    assert.equal(save.player.reputation.concord, rep+1);
    save = reload(save);
    assert.ok(sellCommodity(save, 'rook', 'food', 10).ok);
    assert.equal(save.player.reputation.concord, rep+1);
});

test('Friendly adds one local patrol without changing public work and closes stale offers', () => {
    for (const port of ['rook','nacre','league-yard','ash-register-vault']) {
        const save = career(port), faction = LOCATIONS[port].faction;
        const before = structuredClone(save.world.offers[port]);
        assert.equal(patrol(save, port), undefined);
        save.player.reputation[faction] = 30;
        refreshMissionOffers(save);
        const job = patrol(save, port);
        assert.ok(job, port);
        assert.equal(LOCATIONS[job.targetZone].systemId, LOCATIONS[port].systemId);
        assert.notEqual(job.targetZone, port);
        assert.equal(job.faction, faction);
        assert.equal(job.reward + job.complication.bonus, warrantReward(port, job.warrantDestination, job.pilot.tier, job.hullId, job.escortCount, 0)
            + job.plan.premium + (LOCATIONS[job.warrantDestination].security.danger >= .7 ? 45000 : LOCATIONS[job.warrantDestination].security.danger >= .45 ? 15000 : 10500));
        assert.deepEqual(save.world.offers[port].filter(m => !m.factionPatrol), before);
        save.player.reputation[faction] = 29;
        assert.equal(acceptMission(save, port, job.id).ok, false);
        refreshMissionOffers(save);
        assert.equal(patrol(save, port), undefined);
    }
});

test('old boards gain patrols on load, and the same pinned raider pays once after a reload', () => {
    let save = career('league-yard');
    save.player.reputation.alliance = 30;
    save = reload(save);
    const job = patrol(save, 'league-yard');
    const cash = save.player.credits;
    assert.ok(missionBriefing(job).includes(job.targetName));
    assert.ok(acceptMission(save, job.origin, job.id).ok);
    save = reload(save);
    assert.equal(patrol(save, job.origin), undefined);
    const active = save.activeMissions.find(m => m.id === job.id);
    assert.deepEqual(active.pilot, job.pilot);
    assert.equal(active.hullId, job.hullId);
    assert.ok(completeBountyMission(save, job.id).ok);
    assert.equal(save.player.credits, cash + job.reward + job.complication.bonus);
    assert.equal(save.player.reputation.alliance, 34);
    assert.equal(save.player.reputation.concord, 8);
    assert.equal(completeBountyMission(save, job.id).ok, false);
    assert.equal(patrol(reload(save), job.origin), undefined);
});

test('paid field claims earn their sponsor standing once, with half credit for samples', () => {
    for (const [kind, port, sample, gain] of [['mining','rook',false,2],['mining','rook',true,1],['salvage','helix',false,2]]) {
        const save = career(port);
        const job = save.world.offers[port].find(m => m.kind === kind && !!m.sample === sample);
        assert.ok(acceptMission(save, port, job.id).ok);
        const active = save.activeMissions[0];
        save.player.cargo[job.commodity] = job.quantity;
        assert.equal(completeMissionsAtDock(save, port).length, 0);
        active[kind === 'mining' ? 'mined' : 'salvaged'] = job.quantity;
        assert.equal(completeMissionsAtDock(save, port).length, 1);
        assert.equal(completeMissionsAtDock(save, port).length, 0);
        assert.equal(save.player.reputation.concord, 12 + gain);
    }
});
