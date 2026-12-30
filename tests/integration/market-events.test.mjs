import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {COMMODITIES, LOCATIONS, MARKET_LOCATION_IDS} from '../../src/game/data.js';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {buyCommodity, sellCommodity, quoteCommodityTrade, liveBid, marketLists, tickEconomy, deliverCargo} from '../../src/game/economy.js';
import {convoyLost, createMarketEvents, marketReport, marketLine, MARKET_RADIO, protectConvoy,
    startMarketEvent, tickMarketEvents} from '../../src/game/marketEvents.js';
import {GameUI} from '../../src/game/ui.js';
import {getTutorialQuest} from '../../src/game/tutorialCampaign.js';
import {getLanguage, setLanguage, t} from '../../src/game/i18n.js';

const fresh = () => createNewSave(4242, {tutorial:false});
const sector = port => SYSTEMS[LOCATIONS[port].systemId].sectorId;

test('flight time schedules deterministic reports and waits for room across the whole fade', () => {
    const save = fresh(), {world:w} = save;
    const state = w.marketEvents;
    assert.ok(state.nextAt >= 900 && state.nextAt <= 1500);
    tickEconomy(w, 2000);
    assert.equal(state.active.length, 0);
    w.time = state.nextAt - 1;
    tickMarketEvents(save);
    assert.equal(state.active.length, 0);
    const copy = hydrateSave(save);
    w.time = copy.world.time = state.nextAt;
    const event = tickMarketEvents(save);
    assert.deepEqual(tickMarketEvents(copy), event);
    assert.ok(event.until - event.at >= 1200 && event.until - event.at <= 2400);
    assert.ok(state.nextAt - w.time >= 900 && state.nextAt - w.time <= 1500);
    assert.equal(startMarketEvent(w, 'festival', 'rook'), undefined);
    w.time++;
    const other = startMarketEvent(w, 'convoy', 'meridian-prime');
    assert.ok(other);
    assert.equal(startMarketEvent(w, 'festival', 'blackglass'), undefined);
    const first = Math.min(event.until, other.until);
    w.time = first + 299;
    tickMarketEvents(save);
    assert.deepEqual(state.active, [event, other]);
    w.time++;
    assert.ok(tickMarketEvents(save));
    assert.equal(state.active.length, 2);
    assert.equal(new Set(state.active.map(e => sector(e.port))).size, 2);
});

test('mine strike cuts current stock once, survives reload and fades linearly back to normal', () => {
    const save = fresh(), {world:w} = save;
    assert.equal(startMarketEvent(w, 'strike', 'helix'), undefined);
    assert.equal(startMarketEvent(w, 'blockade', 'helix'), undefined);
    const before = w.market.vesper.ore.supply;
    const event = startMarketEvent(w, 'strike', 'vesper');
    assert.equal(w.market.vesper.ore.supply, Math.floor(before / 2));
    w.time = event.until;
    w.marketEvents.nextAt = w.time + 600;
    tickMarketEvents(save);
    assert.equal(w.market.vesper.ore.eventBias, .25);
    w.time += 150;
    tickMarketEvents(save);
    const restored = hydrateSave(save);
    assert.deepEqual(restored.world.market.vesper.ore, w.market.vesper.ore);
    assert.equal(restored.world.market.vesper.ore.eventBias, .125);
    restored.world.time += 150;
    tickMarketEvents(restored);
    assert.equal(restored.world.marketEvents.active.length, 0);
    assert.equal(restored.world.market.vesper.ore.eventBias, undefined);
    assert.equal(restored.world.market.vesper.ore.lastPrice, quoteCommodityTrade(restored,'vesper','ore','buy').unitPrice);
});

test('all supported port and event pairs use the same rounded crossings for previews, deliveries and split returns', () => {
    const save = fresh(), {world:w, player:p} = save;
    p.credits = 1e6;
    for (const port of MARKET_LOCATION_IDS) {
        const original = w.market[port];
        for (const kind of Object.keys(MARKET_RADIO)) {
            w.market[port] = structuredClone(original);
            w.marketEvents = createMarketEvents(w.seed);
            const event = startMarketEvent(w, kind, port);
            if (!event) continue;
            for (const [id, bias] of Object.entries(event.goods)) {
                const item = w.market[port][id];
                assert.equal(item.eventBias, bias);
                if (kind !== 'strike') assert.ok(Math.abs(item.lastPrice - original[id].lastPrice * (1 + bias)) <= 1.2);
                deliverCargo(w.market, port, {[id]: 5}, w.seed, w.economyClock);
                const quote = quoteCommodityTrade(save, port, id, 'buy', 30);
                if (!marketLists(port, id)) {
                    assert.equal(quote.reason, 'unlisted');
                    const bid = liveBid(w, port, id);
                    p.cargo[id] = 1;
                    assert.equal(sellCommodity(save, port, id, 1).total, bid);
                    p.credits -= bid;
                    continue;
                }
                assert.equal(item.lastPrice, quote.unitPrice);
                const buy = buyCommodity(save, port, id, 30);
                assert.equal(buy.total, quote.total);
                const bid = liveBid(w, port, id);
                const sale = sellCommodity(save, port, id, 1);
                assert.equal(sale.total, bid);
                assert.equal(sale.total + sellCommodity(save, port, id, 29).total, buy.total);
                assert.equal(p.credits, 1e6);
            }
        }
        w.market[port] = original;
    }
});

test('legacy saves schedule from now and invalid or duplicate records cannot inject price changes', () => {
    const save = fresh();
    save.world.time = 5000;
    const e = startMarketEvent(save.world, 'convoy', 'rook');
    e.goods.medicine = 100;
    save.world.marketEvents.active.push({...e, port:'azure'});
    const restored = hydrateSave(save);
    assert.equal(restored.world.marketEvents.active.length, 1);
    assert.equal(restored.world.market.rook.medicine.eventBias, .30);
    delete save.world.marketEvents;
    const legacy = hydrateSave(save);
    assert.deepEqual(legacy.world.marketEvents, createMarketEvents(save.world.seed, 5000));
    assert.equal(legacy.world.market.rook.medicine.eventBias, undefined);
    save.world.marketEvents = {active:[{...e, port:'missing'}, {...e, kind:'unknown'}]};
    assert.deepEqual(hydrateSave(save).world.marketEvents.active, []);
});

test('convoy losses use the scheduled or original destination and a rescue protects one sector once', () => {
    const s = {save:fresh()};
    s.save.player.dockedAt = undefined;
    const njord = {variant:'drover', role:'trader', name:'Njord', cargo:{machinery:9}, task:{kind:'flee', prior:{port:'azure'}}};
    const brigid = {variant:'caravan', role:'trader', name:'Brigid', cargo:{food:14}, schedule:{destinationId:'meridian-prime'}};
    assert.equal(convoyLost({...s,arena:{}}, njord), undefined);
    assert.equal(convoyLost(s, {...njord, captured:true}), undefined);
    protectConvoy(s.save);
    protectConvoy(s.save);
    s.save = hydrateSave(s.save);
    assert.equal(convoyLost(s, brigid).port, 'meridian-prime');
    assert.equal(convoyLost(s, njord), undefined);
    assert.equal(convoyLost(s, njord).port, 'azure');
});

test('traffic waits for a quiet channel, and a visiting pilot reports across the sector after 120 seconds', () => {
    const s = session(), {save} = s;
    s.arena = null;
    s.autopilot = true;
    s.hostilesVisibleNear = () => false;
    s.persistSave = () => {};
    const event = startMarketEvent(save.world, 'convoy', 'rook');
    let heard;
    s.ui.showPilotLine = (speaker, text) => { heard = {speaker, text}; };
    s.ui.commsMessage = {story:true};
    s.updateTravelRadio();
    assert.equal(event.heard.traffic, undefined);
    s.ui.commsMessage = null;
    s.updateTravelRadio();
    assert.match(heard.speaker, /ROOK/);
    assert.equal(heard.text, marketLine(event, 'traffic'));
    assert.equal(marketReport(save, 'traffic'), undefined);
    save.player.systemId = 'crosswind';
    save.player.dockedAt = 'march-crosswind-exchange';
    save.world.time = 119;
    assert.equal(marketReport(save, 'patron'), undefined);
    save.world.time++;
    const ui = Object.assign(Object.create(GameUI.prototype), {save, dockLocation:save.player.dockedAt, renderDock(){},
        startAdventure(person, script) { this.adventure = {person, script}; }});
    ui.talkToPerson('stock-traffic');
    const node = ui.adventure.script.nodes.news;
    assert.equal(node.deed, event);
    const tip = ui.adventure.script.nodes[node.choices[0].next];
    assert.equal(tip.silent, true);
    assert.ok(tip.text.includes(LOCATIONS.rook.name));
    assert.ok(tip.text.includes(t(COMMODITIES.medicine.name)));
    assert.equal(tip.choices[0].destinationId, 'rook');
    assert.equal(save.world.marketIntel.rook.medicine.price, liveBid(save.world,'rook','medicine'));
    const lang = getLanguage();
    try {
        setLanguage('en');
        assert.doesNotMatch(marketLine(event,'patron'), /Medigel|Rookhaven/);
        assert.match(marketLine(event,'traffic'), /bring us medigel\?/);
        setLanguage('de');
        assert.match(marketLine(event,'patron'), /Konvoi/);
    } finally {setLanguage(lang);}
    node.deed.heard[node.channel] = save.world.time;
    assert.equal(marketReport(hydrateSave(save), 'patron'), undefined);
    assert.equal(ui.dialogueResponse({id:'mara-quill'}, 'market').destinationId, 'rook');
    ui.adventure = undefined;
    ui.talkToPerson('stock-traffic');
    assert.equal(ui.adventure.script.start, 'tip', 'a repeat visit skips the spoken rumour');
});

test('trade tips give the affected port, both goods and a course, even for pickups and repeat visits', () => {
    const person = {id:'mara-vek'};
    for (const [kind, port] of [['glut','azure'], ['strike','vesper'], ['festival','march-lantern-promenade'],
        ['blockade','kestrel-shelter'], ['convoy','march-needlepoint-relay']]) {
        const save = fresh();
        const event = startMarketEvent(save.world, kind, port);
        save.world.time = 120;
        save.world.npcMemory[person.id] = {topics:{market:5}};
        const ui = Object.assign(Object.create(GameUI.prototype), {save, dockLocation:'helix'});
        const response = ui.dialogueResponse(person, 'market');
        assert.equal(response.destinationId, port);
        assert.ok(response.text.includes(LOCATIONS[port].name));
        ui.rememberMarketTip(response);
        for (const [id, bias] of Object.entries(event.goods)) {
            assert.ok(response.text.includes(t(COMMODITIES[id].name)));
            assert.equal(save.world.marketIntel[port][id].price, liveBid(save.world, port, id));
            if (bias < 0) assert.ok(response.text.includes(t('BUY')));
        }
        if (kind === 'convoy') {
            assert.equal(response.route.commodityId, 'electronics');
            assert.equal(response.route.sellPrice, liveBid(save.world, port, 'electronics'));
            assert.equal(ui.barTradeRoutes()[0].destinationId, port);
        }
        if (kind === 'glut') assert.equal(response.route, undefined);
        save.world.time = event.until + 300;
        tickMarketEvents(save);
        assert.notEqual(ui.barMarketEvent(), event);
    }
});

test('the bar waits for the sector delay and an open route before it names a remote market', () => {
    const save = createNewSave(4242, {tutorial:true});
    const quest = getTutorialQuest(save);
    quest.stepId = 'earn-standing';
    const ui = Object.assign(Object.create(GameUI.prototype), {save, dockLocation:'helix'});
    const event = startMarketEvent(save.world, 'convoy', 'march-needlepoint-relay');
    save.world.time = 119;
    quest.flags.gateOpen = true;
    assert.equal(ui.barMarketEvent(), undefined);
    save.world.time++;
    quest.flags.gateOpen = false;
    assert.equal(ui.barMarketEvent(), undefined);
    assert.equal(ui.barPeople().some(p => p.report), false);
    assert.ok(ui.barTradeRoutes().every(r => LOCATIONS[r.destinationId].systemId === save.player.systemId));
    quest.flags.gateOpen = true;
    assert.equal(ui.barMarketEvent(), event);
    assert.equal(ui.barPeople().find(p => p.report).report, event);
});
