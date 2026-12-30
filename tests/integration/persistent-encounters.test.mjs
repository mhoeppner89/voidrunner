import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {COMMODITIES, LOCATIONS, MARKET_LOCATION_IDS} from '../../src/game/data.js';
import {SYSTEMS} from '../../src/game/galaxy.js';
import {changeVoyage, severContact} from '../../src/game/captains.js';
import {captainAshore, captainContact, captainConversation, captainId} from '../../src/game/captainVisits.js';
import {barRoster} from '../../src/game/barCustomers.js';
import {castAt, regularId} from '../../src/game/barRegulars.js';
import {beforeMemoryJump, checkpointRival, rememberPilot, spawnRival, tickMemory} from '../../src/game/careerMemory.js';
import {convoyLost, relieveShortage, startMarketEvent, stillShort, tickMarketEvents, protectConvoy} from '../../src/game/marketEvents.js';
import {portWire} from '../../src/game/portWire.js';
import {GameUI} from '../../src/game/ui.js';
import {setLanguage} from '../../src/game/i18n.js';

const restore = save => hydrateSave(JSON.parse(JSON.stringify(save)));
function flight(save) {
    const s = session();
    s.save = save ?? createNewSave(4242, {tutorial:false});
    s.arena = undefined;
    delete s.save.player.dockedAt;
    s.save.player.hull = 200;
    s.save.world.time = Math.max(s.save.world.time, 100);
    s.shipTracksPlayer = () => true;
    s.persistSave = () => {};
    s.ui.showPilotLine = s.ui.pushSensor = () => {};
    s.wreckNodes = [];
    s.hyperdriveInterceptIds = new Set();
    return s;
}
// Pull a freighter out of a real fight, the way the pilot does it.
function rescue(s) {
    const trader = s.spawnShip('trader', [10,0,-220]);
    const raider = s.spawnShip('pirate', [80,0,-410], undefined, 'Smiler', {temperament:'aggressive'}, {placed:true});
    raider.targetId = 'player';
    s.damageShip(trader, 2, raider.id, trader.position);
    s.destroyShip(raider, 'player');
    return trader;
}
function dock(s, port, time) {
    changeVoyage(s);
    s.save.world.time = time;
    s.save.player.dockedAt = port;
    s.save.player.systemId = LOCATIONS[port].systemId;
}
const contacts = port => (LOCATIONS[port].people ?? []).map(p => p.id);

test('a rescued captain gets home, sits in a real seat and tells each story once', () => {
    const s = flight(), trader = rescue(s), w = s.save.world, [c] = w.captains;
    assert.equal(c.vessel, trader.name);
    assert.notEqual(c.person, trader.name);
    assert.equal(c.how, 'pirates');
    assert.ok((trader.cargo[c.good] ?? 0) > 0);
    assert.ok(LOCATIONS[c.port]);
    const at = c.at;
    s.ships = [];
    dock(s, c.port, at + 239);
    assert.equal(captainAshore(s.save, c.port), undefined, 'the freighter needs time to get home');
    w.time = at + 240;
    assert.equal(captainAshore(s.save, c.port), c);
    s.save.player.dockedAt = c.port === 'rook' ? 'azure' : 'rook';
    assert.equal(captainAshore(s.save, s.save.player.dockedAt), undefined);
    s.save.player.dockedAt = c.port;
    w.time = at + 240 + 1800;
    assert.equal(captainAshore(s.save, c.port), undefined, 'every third shift is a run');
    w.time = at + 240 + 2700;
    const guest = captainContact(s.save, c.port, contacts(c.port));
    assert.equal(guest.name, c.person);
    const room = barRoster(c.port, [...contacts(c.port), guest.id], w.time);
    assert.equal(Object.values(room).filter(person => person.id === guest.id).length, 1);

    const script = captainConversation(s.save, c), hello = script.nodes[script.start];
    assert.ok(hello.text.includes(c.person));
    assert.ok(Object.values(script.nodes).every(node => node.silent));
    hello.deed.heard[hello.channel] = w.time;
    s.save = restore(s.save);
    const [again] = s.save.world.captains;
    assert.equal(captainAshore(s.save, c.port), again, 'stays until the pilot leaves');
    assert.equal(captainConversation(s.save, again).start, 'again');
    const offer=portWire(s.save,again.port,again).notes.find(n=>n.from===again.vessel);
    assert.ok(offer && !offer.action,'the cover offer stays but the bar invitation is spent');
    assert.doesNotMatch(offer.body,/in the bar|in der Bar/);
    s.save.world.time += 5;
    assert.equal(captainAshore(s.save, c.port), undefined);

    again.state = 'returned';
    again.resolvedAt = s.save.world.time;
    s.save.world.time += 300;
    assert.equal(captainAshore(s.save, c.port), again, 'the later favour is its own story');
    assert.notEqual(captainConversation(s.save, again).nodes.hello.text, hello.text);
    again.heard.cover = s.save.world.time;
    s.save.world.time++;
    assert.equal(captainAshore(s.save, c.port), undefined);
});

test('nobody drinks at the bar while lost, angry, outside or in guided play', () => {
    for (const end of ['lost', 'estranged']) {
        const s = flight(), trader = rescue(s), [c] = s.save.world.captains;
        severContact(s, trader, end);
        dock(s, c.port, c.at + 300);
        assert.equal(c.state, end);
        assert.equal(captainAshore(s.save, c.port), undefined);
    }
    const s = flight();
    rescue(s);
    const [c] = s.save.world.captains;
    s.save.world.time = c.at + 300;
    dock(s, c.port, c.at + 300);
    assert.equal(captainAshore(s.save, c.port), undefined, 'the freighter is still flying outside');
    s.ships = [];
    s.save.world.time++;
    changeVoyage(s);
    assert.equal(captainAshore(s.save, c.port), c);
    s.save.story = {ch1:{step:4}};
    assert.equal(captainAshore(s.save, c.port), undefined);
    delete s.save.story;
    s.save.arena = true;
    assert.equal(captainAshore(s.save, c.port), undefined);
});

test('every bar seats a guest without moving the contacts or the cast', () => {
    let seated = 0;
    for (const id of Object.keys(LOCATIONS).filter(id => LOCATIONS[id].services?.bar)) {
        for (let portraitIndex = 0; portraitIndex < 6; portraitIndex++) {
            const s = flight(), w = s.save.world;
            const c = {key:'k'+portraitIndex, name:'Quiet Star', vessel:'Quiet Star', person:'Noor Idris', port:id, system:LOCATIONS[id].systemId,
                portraitIndex, how:'pirates', state:'ready', at:100, heard:{}};
            w.captains = [c];
            dock(s, id, 400);
            const fixed = contacts(id), people = [...fixed, ...castAt(s.save, id, fixed).map(regularId)];
            const guest = captainContact(s.save, id, people);
            const before = barRoster(id, people, 400);
            if (!guest) continue;
            seated++;
            const after = barRoster(id, [...people, guest.id], 400);
            for (const person of people) {
                const seat = Object.keys(before).find(key => before[key].id === person);
                if (seat) assert.equal(after[seat]?.id, person, id);
            }
            assert.equal(Object.values(after).filter(person => person.id === guest.id).length, 1, id + portraitIndex);
        }
    }
    assert.ok(seated > 100, String(seated));
});

test('the dock menu, bar and wire agree on the guest in both languages', () => {
    const s = flight();
    rescue(s);
    s.ships = [];
    const [c] = s.save.world.captains;
    dock(s, c.port, c.at + 300);
    const ui = Object.create(GameUI.prototype);
    Object.assign(ui, {save:s.save, dockLocation:c.port});
    try {
        for (const language of ['en', 'de']) {
            setLanguage(language);
            const guest = ui.barPeople().find(person => person.captain);
            assert.equal(guest.id, captainId(c));
            const note = portWire(s.save, c.port, c).notes.find(n => n.from === c.vessel);
            assert.equal(note.action, 'bar');
            assert.ok(note.title.includes(c.person));
            for (const how of ['pirates','hijack','power','repair','debris','cargo',undefined])
                for (const state of ['ready','returned']) {
                    const script = captainConversation(s.save, {...c, how, state, resolvedAt:c.at});
                    for (const {text, choices = []} of Object.values(script.nodes))
                        assert.doesNotMatch([text, ...choices.map(choice => choice.label)].join(' '), /undefined|\{|\}/);
                }
        }
    } finally { setLanguage('en'); }
});

test('a captain remembers the actual freight at the rescue without promising a delivery',()=>{
    const save={world:{time:300}};
    const c={system:'helios-verge',person:'Sofie Marchetti',vessel:'MV Silent Orbit',how:'pirates',state:'ready',at:10};
    try {
        for(const language of ['en','de']){
            setLanguage(language);
            const heard = new Set();
            for(const [good,item] of Object.entries(COMMODITIES)){
                const {hello,cargo}=captainConversation(save,{...c,good}).nodes;
                if(!item.legal){assert.equal(cargo,undefined); continue;}
                assert.ok(hello.choices.some(choice=>choice.next==='cargo'),good);
                assert.ok(cargo.text.length>20 && !heard.has(cargo.text),good);
                assert.equal(cargo.returnTo,'hello');
                heard.add(cargo.text);
                if (good==='water') assert.match(cargo.text,language==='de'?/Druckanzeige/:/pressure gauge/);
            }
            assert.equal(captainConversation(save,c).nodes.cargo,undefined);
            assert.equal(captainConversation(save,{...c,how:'repair',good:'water'}).nodes.cargo,undefined);
        }
    } finally {setLanguage('en');}
});

function ace(s) {
    return s.spawnShip('pirate', [0,0,-250], undefined, 'Ash Moth', {tier:'ace',temperament:'steady'}, {hullId:'scrapper'});
}

test('a pirate who had to run brings one more pilot after each lost fight', () => {
    const s = flight(), r = () => s.save.world.rival;
    s.save.player.systemId = 'redwake';
    let ship = ace(s);
    ship.playerHullDamage = ship.maxHull;
    assert.ok(rememberPilot(s, ship, 'fled'));
    assert.equal(r().losses, 1);
    s.ships = [];
    ship = spawnRival(s, [0,0,-1600]);
    assert.equal(ship.rivalWing.length, 1);
    ship.playerHullDamage = ship.maxHull;
    rememberPilot(s, ship, 'fled');
    s.ships = [];
    s.careerRegionAt = () => ({danger:.8, piratePressure:.8});
    ship = spawnRival(s, [0,0,-1600]);
    assert.equal(ship.rivalWing.length, 2);
    assert.ok(ship.rivalWing.every(pilot => pilot.targetId === 'player' && pilot.hostile));

    ship.rivalWing[0].hull = 0;
    ship.rivalWing[1].hull = Math.floor(ship.rivalWing[1].maxHull*.42);
    const damage={radarWear:.38,driveSide:-1,driveWear:.2,crippled:true,gunWear:.07,gunsDamaged:false,snaredUntil:72};
    Object.assign(ship.rivalWing[1],damage);
    checkpointRival(s, ship);
    const again = flight(restore(s.save));
    tickMemory(again);
    const back = again.ships.find(pilot => pilot.rival);
    assert.equal(back.rivalWing.length, 1, 'a dead wingman stays dead');
    assert.equal(back.rivalWing[0].hull, ship.rivalWing[1].hull);
    assert.equal(back.rivalWing[0].hullId, ship.rivalWing[1].hullId);
    for(const [key,value] of Object.entries(damage))assert.equal(back.rivalWing[0][key],value,key);
});

test('winning or losing track of the pilot earns no reinforcements, and old careers keep their escort', () => {
    const s = flight(), ship = ace(s);
    ship.targetId = 'player';
    assert.ok(beforeMemoryJump(s));
    assert.equal(s.save.world.rival.losses ?? 0, 0);
    s.ships = [];
    assert.equal(spawnRival(s, [0,0,-1600]).rivalWing.length, 0);

    const legacy = JSON.parse(JSON.stringify(s.save)), old = legacy.world.rival;
    delete old.losses;
    old.lastKind = 'fled';
    delete old.active.wing;
    Object.assign(old.active, {wingAlive:true, wingHull:'scrapper'});
    const again = flight(restore(legacy));
    assert.equal(again.save.world.rival.losses, 1);
    assert.equal(spawnRival(again, [0,0,-1600], undefined, true).rivalWing[0].hullId, 'scrapper');
    old.active.wing = [{hullId:'nonsense'}, null, {hullId:'scrapper', hull:-4}];
    old.losses = 1e9;
    const clean = restore(legacy).world.rival;
    assert.equal(clean.active.wing.length, 1);
    assert.equal(clean.losses, 9);
});

test('news of the hunt for wingmen stays in the sector and ends when the pirate returns', () => {
    const s = flight(), ship = ace(s), w = s.save.world;
    ship.playerHullDamage = ship.maxHull;
    rememberPilot(s, ship, 'fled');
    const port = MARKET_LOCATION_IDS.find(id => LOCATIONS[id].systemId === s.save.player.systemId);
    const heard = () => portWire(s.save, port)?.news.some(item => item.title.includes('Ash Moth')) ?? false;
    const at = w.time;
    w.time = at + 299;
    assert.equal(heard(), false);
    w.time = at + 300;
    assert.equal(heard(), true);
    const away = MARKET_LOCATION_IDS.find(id => SYSTEMS[LOCATIONS[id].systemId].sectorId !== SYSTEMS[s.save.player.systemId].sectorId);
    assert.ok(!portWire(s.save, away)?.news.some(item => item.title.includes('Ash Moth')));
    w.rival.active = {};
    assert.equal(heard(), false);
    w.rival.active = null;
    w.time = at + 1800;
    assert.equal(heard(), false);
});

const njord = (cargo, port = 'vesper') => ({variant:'drover', role:'trader', name:'Long Haul', hull:100, cargo, schedule:{destinationId:port}});

test('a lost convoy leaves its destination short of what it carried, once, until somebody brings it', () => {
    const s = flight(), w = s.save.world, item = w.market.vesper.machinery;
    item.supply = 40;
    const next = w.marketEvents.nextAt;
    const event = convoyLost(s, njord({ore:30, gold:20, machinery:12, food:5}));
    assert.deepEqual([event.port, event.good, event.units], ['vesper', 'machinery', 12], 'Vesper sells ore itself');
    assert.equal(item.supply, 28);
    assert.equal(item.eventBias, .30);
    assert.equal(w.marketEvents.nextAt, next, 'scheduled news keeps its clock');
    assert.equal(convoyLost(s, njord({food:9})), undefined, 'one shortage per port');

    s.save = restore(s.save);
    const w2 = s.save.world, [loaded] = w2.marketEvents.active;
    assert.deepEqual(loaded, event);
    assert.equal(w2.market.vesper.machinery.supply, 28, 'a reload does not empty the shelf again');
    const trade = (kind, quantity) => relieveShortage(s.save, {locationId:'vesper', commodityId:'machinery', kind, quantity});
    trade('buy', 5);
    trade('sell', 5);
    assert.equal(stillShort(loaded), 12, 'the port’s own crates are no delivery');
    trade('sell', 7);
    assert.equal(stillShort(loaded), 5);
    assert.ok(portWire(s.save, 'vesper').news[0].more.includes('5 still missing'));
    trade('sell', 4);
    try {
        setLanguage('de');
        assert.match(portWire(s.save,'vesper').news[0].more,/1 fehlt noch/);
    } finally {setLanguage('en');}
    trade('sell', 9);
    assert.equal(stillShort(loaded), 0);
    assert.equal(loaded.until, w2.time);
    s.save = restore(s.save);
    assert.equal(s.save.world.marketEvents.active.length, 1, 'an early end survives the save');
    s.save.world.marketEvents.nextAt = Infinity;
    s.save.world.time += 150;
    tickMarketEvents(s.save);
    assert.equal(s.save.world.market.vesper.machinery.eventBias, .15);
    s.save.world.time += 151;
    tickMarketEvents(s.save);
    assert.equal(s.save.world.marketEvents.active.length, 0);
    assert.equal(s.save.world.market.vesper.machinery.eventBias, undefined);
});

test('only a real loss outside guided play and sport causes a shortage', () => {
    const none = (change, ship = {}) => {
        const s = flight();
        change?.(s);
        assert.equal(convoyLost(s, {...njord({machinery:12}), ...ship}), undefined);
        assert.equal(s.save.world.marketEvents.active.length, 0);
    };
    none(s => { s.arena = {}; });
    none(s => { s.activeRace = {}; });
    none(s => { s.save.story = {ch1:{step:4}}; });
    none(s => { s.save.player.dockedAt = 'helix'; });
    none(undefined, {cargo:{}});
    none(undefined, {cargo:{ore:12}});
    none(undefined, {cargo:undefined});
    none(undefined, {captured:true});
    none(undefined, {storyRole:'courier'});
    none(undefined, {variant:'mule'});
    none(undefined, {schedule:{destinationId:'missing'}});
    none(s => protectConvoy(s.save));
    const s = flight();
    assert.ok(convoyLost(s, {...njord({machinery:12}), variant:'mule', schedule:{destinationId:'vesper', escorted:true}}));
});

test('losses and scheduled news keep separate places and invalid losses are dropped', () => {
    const s = flight(), w = s.save.world;
    assert.ok(startMarketEvent(w, 'festival', 'rook'));
    assert.ok(convoyLost(s, njord({food:10})));
    assert.equal(convoyLost(s, njord({food:10}, 'azure')), undefined, 'one loss per sector');
    assert.ok(convoyLost(s, njord({food:10}, 'meridian-prime')));
    assert.equal(w.marketEvents.active.length, 3);
    assert.equal(restore(s.save).world.marketEvents.active.length, 3);
    const loss = w.marketEvents.active.find(e => e.good);
    const other = w.marketEvents.active.filter(e => e !== loss);
    for (const bad of [{good:'gold'}, {good:'constructor'}, {units:0}, {units:1e6}, {net:'x'}, {vessel:5}, {until:loss.at - 1}, {until:loss.at + 9999}]) {
        w.marketEvents.active = [{...loss, ...bad}, ...other];
        assert.equal(restore(s.save).world.marketEvents.active.length, 2, JSON.stringify(bad));
    }
});

test('a distress convoy fails with its last freighter, never while one is still flying', () => {
    const s = flight(), port = 'vesper';
    s.save.player.systemId = LOCATIONS[port].systemId;
    const call = (name, cargo) => ({...njord(cargo), name, variant:'mule', role:'miner', schedule:undefined,
        distressVariant:'convoy', distressEventId:'d1', distressRole:'miner'});
    const first = call('Hearthward', {machinery:9}), last = call('Last Lantern', {machinery:6});
    s.ships = [first, last];
    assert.equal(convoyLost(s, first), undefined);
    first.hull = 0;
    const event = convoyLost(s, last);
    assert.equal(event.vessel, 'Last Lantern');
    assert.equal(event.good, 'machinery');
    assert.equal(LOCATIONS[event.port].systemId, s.save.player.systemId);
});
