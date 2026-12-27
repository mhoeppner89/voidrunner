import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {LOCATIONS} from '../../src/game/data.js';
import {hydrateSave} from '../../src/game/save.js';
import {GameUI} from '../../src/game/ui.js';
import {seededRandom} from '../../src/game/random.js';
import {t} from '../../src/game/i18n.js';
import {sayDeed} from '../../src/game/careerMemory.js';
import {DEED_LINES, barStory, patrolReport, recentDeed, recordDeed, routineInspectionChance} from '../../src/game/worldDeeds.js';

function flight() {
    const s = session();
    s.arena = undefined;
    s.shipTracksPlayer = () => true;
    s.persistSave = () => {};
    s.wreckNodes = [];
    s.hyperdriveInterceptIds = new Set();
    s.lines = [];
    s.ui.pushSensor = () => {};
    s.ui.showPilotLine = (speaker, text) => s.lines.push({speaker, text});
    return s;
}
function patrol(s) {
    const ship = s.spawnShip('patrol', [0,0,-140]);
    ship.playerIdentified = true;
    return ship;
}

test('career reports stay local for two minutes, expire at thirty and survive old and new save imports', () => {
    const s = flight(), {world, player} = s.save;
    world.time = 35;
    recordDeed(s, 'busted');
    assert.deepEqual(patrolReport(s.save), {kind:'busted', system:'helios-verge', sector:'helios-march', at:35, heard:{}});
    player.systemId = 'crosswind';
    world.time += 119;
    assert.equal(patrolReport(s.save), undefined);
    world.time++;
    assert.equal(patrolReport(s.save).kind, 'busted');
    player.systemId = 'meridian';
    assert.equal(patrolReport(s.save), undefined);
    player.systemId = 'helios-verge';
    assert.ok(sayDeed(s, patrol(s), 'patrol', {report:patrolReport(s.save)}));
    const copy = JSON.parse(JSON.stringify(s.save));
    const resumed = hydrateSave(copy);
    assert.deepEqual(resumed.world.deeds, world.deeds);
    assert.equal(recentDeed(resumed, 'patrol'), undefined);
    resumed.world.time = 1835;
    assert.equal(patrolReport(resumed), undefined);
    assert.equal(recentDeed(resumed, 'traffic'), undefined);
    assert.deepEqual(hydrateSave(resumed).world.deeds, []);
    delete copy.world.deeds;
    assert.deepEqual(hydrateSave(copy).world.deeds, []);
    copy.world.deeds = [null, {kind:'busted', at:200, system:'meridian'}, {kind:'bad', system:'meridian', at:1}];
    assert.deepEqual(hydrateSave(copy).world.deeds, []);
    for (let i = 0; i < 12; i++) recordDeed(s, 'warrant', 'Pilot ' + i);
    assert.equal(world.deeds.length, 8);
    assert.equal(world.deeds[0].name, 'Pilot 4');
    assert.deepEqual(hydrateSave(s.save).world.deeds, world.deeds);
});

test('only the successful ejection or kill of a veteran or ace mark counts, once', () => {
    for (const [tier, capture] of [['veteran',true], ['ace',false], ['novice',true]]) {
        const s = flight(), {world} = s.save;
        const mission = world.offers.helix.find(m => m.kind === 'bounty');
        s.save.activeMissions.push(mission);
        const ship = s.spawnShip('bounty', [0,0,-100], mission.id, mission.targetName, {tier}, {faction:'pirates'});
        if (capture) {
            assert.ok(s.ejectPilot(ship));
            assert.ok(!s.ejectPilot(ship));
        }
        s.destroyShip(ship, 'player');
        assert.deepEqual(world.deeds.map(d => [d.kind,d.name]), tier === 'novice' ? [] : [['warrant',mission.targetName]]);
    }
});

test('a live patrol must actually have been hit by the pirate the player stops', () => {
    const s = flight(), officer = patrol(s), pirate = s.spawnShip('pirate', [10,0,-240]);
    officer.combatThreatId = pirate.id;
    s.tryRescueGratitude(pirate);
    assert.equal(s.save.world.deeds.length, 0);
    s.damageShip(officer, 2, pirate.id, officer.position);
    s.destroyShip(pirate, 'player');
    assert.deepEqual(s.save.world.deeds.map(d => d.kind), ['assist']);
    const trader = s.spawnShip('trader', [10,0,-200]), raider = s.spawnShip('pirate', [0,0,-250]);
    s.damageShip(trader, 2, raider.id, trader.position);
    s.destroyShip(raider, 'player');
    assert.deepEqual(s.save.world.deeds.map(d => d.kind), ['assist','rescue']);
});

test('an anonymous refusal stays anonymous and a completed seizure is remembered', () => {
    for (const identified of [false,true]) {
        const s = flight(), ship = patrol(s);
        ship.playerIdentified = identified;
        s.save.player.transponder = identified;
        s.save.player.throttle = 1;
        s.beginPatrolInspection(ship);
        s.save.world.time = ship.inspection.replyUntil;
        s.updatePatrolInspection(ship, 1/60, true);
        s.updatePatrolInspection(ship, 1/60, true);
        assert.deepEqual(s.save.world.deeds.map(d => d.kind), identified ? ['refused'] : []);
        s.save.player.transponder = true;
        s.save.player.throttle = 0;
        s.save.player.sealedCargo = [{smuggled:true,units:2}];
        s.updatePatrolInspection(ship, 30, true);
        assert.equal(s.save.player.sealedCargo.length, 0);
        assert.equal(patrolReport(s.save).kind, 'busted');
    }
});

test('routine, dark and local alert checks wait for 30 quiet seconds after the last hostile', () => {
    for (const trigger of ['routine','dark','alert']) {
        const s = flight(), ship = patrol(s), {world, player} = s.save;
        ship.routineInspectionRoll = trigger === 'routine' ? 0 : .99;
        player.transponder = trigger !== 'dark';
        if (trigger === 'alert') s.raiseLocalSecurityAlert(90);
        const pirate = s.spawnShip('pirate', [0,0,-200]);
        pirate.targetId = undefined;
        s.updateSearchAI(ship, 1/60);
        assert.equal(ship.inspection, undefined);
        assert.notEqual(ship.routineInspectionRoll, undefined);
        assert.deepEqual(s.lines, []);
        world.time += 32;
        pirate.position[2] = -5000;
        pirate.targetId = 'player';
        assert.equal(s.beginPatrolInspection(ship), false);
        pirate.hull = 0;
        world.time += 29.99;
        s.updateSearchAI(ship, 1/60);
        assert.equal(ship.inspection, undefined);
        world.time += .02;
        s.updateSearchAI(ship, 1/60);
        assert.equal(ship.inspection?.startedAt, world.time, trigger);
    }
});

test('combat ends a hail, scan or search silently before refusal or seizure', () => {
    for (const phase of ['hail','scan','search']) {
        const s = flight(), ship = patrol(s), {world, player} = s.save;
        const reputation = {...player.reputation};
        player.transponder = ship.playerIdentified = phase !== 'search';
        player.throttle = phase === 'scan' ? 0 : 1;
        player.sealedCargo = [{smuggled:true,units:2}];
        assert.ok(s.beginPatrolInspection(ship));
        if (phase === 'search') s.beginSearch(ship, player.position, 'patrol');
        if (phase === 'scan') s.updatePatrolInspection(ship, 3.99, true);
        world.time = ship.inspection.replyUntil;
        s.spawnShip('pirate', [0,0,-200]);
        s.lines.length = 0;
        s.ui.pushEvent = s.ui.pushSensor = () => assert.fail('unexpected inspection notice');
        assert.equal(s.updateSearchAI(ship, 1/60), false);
        assert.equal(s.playerInspectionPatrol(), undefined);
        assert.equal(ship.search, undefined);
        assert.equal(ship.searchHold, false);
        assert.equal(ship.destination, undefined);
        assert.equal(player.sealedCargo.length, 1);
        assert.deepEqual(player.reputation, reputation);
        assert.equal(s.localSecurityAlertActive(), false);
        assert.deepEqual(world.deeds, []);
        assert.deepEqual(s.lines, []);
    }
});

test('reinforcement gaps and a fight before patrol arrival also delay inspections', () => {
    for (const key of ['waveOwner','raidReserve','liveFleet','storyGroup','distress']) {
        const s = flight(), {world} = s.save;
        if (key === 'distress') world.distress = {active:{variant:'convoy',force:{tier:2,start:0,pirates:1}}};
        else s[key] = {};
        s.updateShips(1/60);
        if (key === 'distress') world.distress.active = null;
        else delete s[key];
        const ship = patrol(s);
        world.time += 29;
        assert.equal(s.beginPatrolInspection(ship), false, key);
        world.time++;
        assert.ok(s.beginPatrolInspection(ship), key);
    }
});

test('a single seeded Concord roll uses the newest known report and preserves mandatory checks', () => {
    for (const [kinds, chance] of [[[],.22],[['assist','assist'],.15],[['assist','busted'],.30],[['refused','refused'],.30]]) {
        const s = flight(), ship = patrol(s);
        const roll = seededRandom(s.save.world.seed + ':routine-inspection:1')();
        assert.equal(ship.routineInspectionRoll, roll);
        for (const kind of kinds) recordDeed(s,kind);
        assert.equal(routineInspectionChance(patrolReport(s.save)), chance);
        s.updateSearchAI(ship, 1/60);
        assert.equal(!!ship.inspection, roll < chance);
        assert.equal(ship.routineInspectionRoll, undefined);
        s.save.world.time = 1800;
        assert.equal(routineInspectionChance(patrolReport(s.save)), .22);
    }
    for (const [kind, roll, dark, alert, stop] of [
        ['assist',.19,false,false,false], ['assist',.14,false,false,true],
        ['refused',.26,false,false,true], ['busted',.30,false,false,false],
        ['assist',.99,true,false,true], ['assist',.99,false,true,true],
    ]) {
        const s = flight(), ship = patrol(s);
        recordDeed(s, kind);
        ship.routineInspectionRoll = roll;
        s.save.player.transponder = !dark;
        if (alert) s.raiseLocalSecurityAlert(90);
        s.updateSearchAI(ship, 1/60);
        assert.equal(!!ship.inspection, stop, [kind,roll,dark,alert].join('/'));
        if ((!dark && !alert && kind === 'assist' && !stop) || kind === 'refused')
            assert.ok(DEED_LINES.patrol[kind].some(line => t(line) === s.lines[0].text));
    }
});

test('only delivered lines count, with three distinct tellers at most and no mission interruption', () => {
    const s = flight(), {world} = s.save;
    const pirate = s.spawnShip('pirate', [0,0,-200]);
    pirate.playerIdentified = true;
    recordDeed(s, 'rival', 'Old Smoke');
    const deed = world.deeds[0];
    s.ui.commsMessage = {reserved:true};
    assert.equal(sayDeed(s, pirate, 'pirate'), false);
    s.ui.commsMessage = null;
    s.noteChatter('previous');
    world.time = 29;
    assert.equal(sayDeed(s, pirate, 'pirate'), false);
    assert.deepEqual(deed.heard, {});
    world.time = 30;
    assert.ok(sayDeed(s, pirate, 'pirate'));
    world.time = 120;
    assert.equal(sayDeed(s, pirate, 'pirate'), false);
    assert.equal(recentDeed(s.save, 'traffic'), deed);
    s.save.player.navTargetId = 'helix';
    s.autopilot = true;
    s.hostilesVisibleNear = () => false;
    world.travelRadioHeard = ['helios-harvest','helios-tags','helios-names'];
    s.updateTravelRadio();
    assert.equal(s.lines.at(-1).speaker, t('Traffic control'));
    assert.equal(deed.heard.traffic, 120);
    const person = LOCATIONS.helix.people[0];
    const ui = Object.assign(Object.create(GameUI.prototype), {save:s.save, dockLocation:'helix'});
    const response = ui.dialogueResponse(person, 'greeting');
    assert.equal(response.text, t('So that pirate is finally dead. I kept expecting you to come home on a tow.'));
    assert.equal(deed.heard.family, undefined);
    const panel = {style:{},classList:{remove(){},toggle(){}},setAttribute(){},querySelector(){}};
    ui.root = {querySelector:() => panel};
    ui.portraitImage = () => '';
    ui.adventure = {person,node:response,nodeId:'@greeting',transcript:[],asked:new Set()};
    ui.renderAdventure();
    ui.renderAdventure();
    assert.equal(ui.adventure.transcript.length, 1);
    assert.deepEqual(deed.heard, {pirate:30, traffic:120, family:120});
    assert.equal(barStory(s.save, person, 'greeting'), undefined);
    const patron = LOCATIONS['march-crosswind-exchange'].people[0];
    assert.equal(barStory(s.save, patron, 'rumour'), undefined);
    recordDeed(s, 'rescue');
    assert.equal(barStory(s.save, patron, 'rumour').text, t(DEED_LINES.patron.rescue[0]));
});

test('pirate recognition keeps the original bark cooldown and the next seeded draws', () => {
    const run = withHistory => {
        const s = flight();
        const pirate = s.spawnShip('pirate', [0,0,-100], undefined, 'Night Tax', {temperament:'aggressive'}, {placed:true});
        pirate.playerIdentified = true;
        pirate.targetId = 'player';
        if (withHistory) recordDeed(s, 'warrant', 'Pale Wolf');
        s.save.world.time = 10;
        s.maybeProximityLine(pirate, s.tmpD.fromArray(pirate.position), s.tmpE.fromArray(s.save.player.position));
        return {s, draws:[pirate.aiRng(),pirate.proxRng()], near:pirate.nearPlayer};
    };
    const plain = run(false), remembered = run(true);
    assert.deepEqual(plain.draws, remembered.draws);
    assert.equal(remembered.near, true);
    assert.equal(remembered.s.lines[0].text, t(DEED_LINES.pirate.warrant[0]));
    assert.ok(remembered.s.recentChatter.has(plain.s.lines[0].text));
    assert.equal(remembered.s.nextChatterAt, plain.s.nextChatterAt);
});

test('a new warrant does not bring back the same bar greeting on the next visit', () => {
    const s = flight(), person = LOCATIONS.helix.people[0];
    recordDeed(s, 'warrant', 'Old Smoke');
    const first = barStory(s.save, person, 'greeting');
    first.deed.heard.family = 0;
    s.save.world.time = 299;
    recordDeed(s, 'warrant', 'Night Tax');
    assert.equal(barStory(s.save, person, 'greeting'), undefined);
    s.save.world.time++;
    assert.equal(barStory(s.save, person, 'greeting').text, t(DEED_LINES.family.warrant[1]));
});
