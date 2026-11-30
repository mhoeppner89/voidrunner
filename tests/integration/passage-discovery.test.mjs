import assert from 'node:assert/strict';
import {test} from 'node:test';
import {GameUI} from '../../src/game/ui.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {LOCATIONS, MISSION_LOCATION_IDS, DOCK_LOCATION_IDS} from '../../src/game/data.js';
import {systemHops} from '../../src/game/galaxy.js';
import {setLanguage} from '../../src/game/i18n.js';
import {getTutorialQuest, tutorialPeople, TUTORIAL_STEPS} from '../../src/game/tutorialCampaign.js';
import {acceptMission, generateMissionOffers} from '../../src/game/missions.js';
import {passages, passageRumour, signalDetails, sitesByRoute} from '../../src/game/passageDiscovery.js';
import {session} from '../helpers/session.mjs';

const routeId = 'siltbank--kestrel-gap';
const [first, second] = sitesByRoute.get(routeId);
const port = 'kestrel-shelter';
const regular = LOCATIONS[port].people[0];
function fly() {
    const game = session();
    game.arena = undefined;
    game.hyperdriveFx = 'none';
    game.save.player.systemId = first.systemId;
    game.save.player.position = [...first.position];
    game.persistSave = () => {};
    game.ui.showToast = () => {};
    game.ui.pushSensor = () => {};
    return game;
}
const reload = save => hydrateSave(JSON.parse(JSON.stringify(save)));

test('each fix reveals only its own site, survives reload and settles a chart contract on the final scan', () => {
    setLanguage('en');
    const game = fly();
    let save = game.save;
    const questSave = createNewSave(14, {tutorial:true});
    assert.equal(signalDetails(questSave, LOCATIONS['mourning-line']), undefined);
    getTutorialQuest(questSave).flags.gateOpen = true;
    assert.equal(signalDetails(questSave, LOCATIONS['mourning-line']).state, 'unknown');
    questSave.arena = {};
    assert.equal(signalDetails(questSave, LOCATIONS['mourning-line']), undefined);
    assert.equal(passages.length, 9);
    for (const route of passages) {
        for (const site of sitesByRoute.get(route.id)) {
            const detail = signalDetails(save, site);
            assert.equal(detail.name, 'Unidentified signal');
            assert.equal(detail.mark, '?');
            assert.notEqual(detail.detail, site.description);
        }
    }
    let chart;
    for (let n = 0; n < 100 && !chart; n++) {
        save.world.offers[port] = generateMissionOffers(port, save, 7, n);
        chart = save.world.offers[port].find(m => m.kind === 'chart');
    }
    assert.ok(acceptMission(save, port, chart.id).ok);
    const credits = save.player.credits, standing = save.player.guildRep.salvage;
    function scan(site) {
        game.getTargetRef = () => ({kind:'location', id:site.id});
        save.player.position = [...site.position];
        game.scanCooldown = 0;
        game.scanTarget();
    }
    scan(first);
    save = game.save = reload(save);
    assert.equal(save.activeMissions[0].routeId, routeId);
    assert.deepEqual(signalDetails(save, first), {state:'fixed', name:first.name, mark:'◇',
        progress:'Fix 1/2', detail:first.description});
    assert.equal(signalDetails(save, second).state, 'unknown');
    scan(second);
    assert.equal(save.player.credits, credits + chart.reward + chart.deposit);
    assert.equal(save.player.guildRep.salvage, standing + 4);
    assert.equal(save.activeMissions.length, 0);
    const restored = reload(save);
    for (const site of [first, second]) assert.equal(signalDetails(restored, site).mark, '✓');
    assert.deepEqual(restored.world.discoveredRouteIds, [routeId]);
    assert.ok(game.currentNavLocationIds().includes(passages.find(r => r.id === routeId).toLocationId));
    delete restored.world.discoveredRouteIds;
    delete restored.world.scannedNodes;
    assert.equal(signalDetails(reload(restored), first).state, 'unknown');
});

test('the scanner cues each site once per sortie, waits twenty seconds and yields to flight restrictions', () => {
    setLanguage('en');
    const game = fly(), {save} = game, lines = [], sounds = [];
    game.ui.pushSensor = line => lines.push(line);
    game.audio.play = id => sounds.push(id);
    const step = (seconds = 1) => { save.world.time += seconds; game.updatePassageSignals(); };
    save.player.position[1] -= 3001;
    step();
    save.player.position[1] += 1;
    save.player.dockedAt = port;
    step();
    save.player.dockedAt = undefined;
    game.autopilot = true;
    step();
    game.autopilot = false;
    game.hyperdriveFx = 'spooling';
    step();
    game.hyperdriveFx = 'none';
    game.ships = [{hostile:true, hull:10, position:save.player.position}];
    step();
    game.ships = [];
    save.quests = createNewSave(7, {tutorial:true}).quests;
    step();
    assert.deepEqual(lines, []);
    save.quests = [];
    step();
    assert.deepEqual(lines, ['UNIDENTIFIED SIGNAL · 3000 km']);
    save.player.position = [...second.position];
    step(19);
    assert.equal(lines.length, 1);
    step();
    step(30);
    assert.equal(lines.length, 2);
    save.player.dockedAt = port;
    step();
    save.player.dockedAt = undefined;
    step();
    assert.equal(lines.length, 3);
    save.player.systemId = 'siltbank';
    step(20);
    save.player.systemId = first.systemId;
    save.world.scannedNodes.push(second.id);
    step();
    assert.equal(lines.length, 4);
    assert.notEqual(lines.at(-1), 'UNIDENTIFIED SIGNAL · 0 km');
    assert.deepEqual(sounds, Array(4).fill('signal-ping'));
});

test('dock rumours cover both endpoints and direct gate neighbours, rotate and retire when charted', () => {
    const save = createNewSave(830);
    const ui = Object.create(GameUI.prototype);
    ui.save = save;
    for (const route of passages) {
        save.world.discoveredRouteIds = passages.filter(r => r !== route).map(r => r.id);
        for (const id of MISSION_LOCATION_IDS) {
            const system = LOCATIONS[id].systemId;
            const nearby = Math.min(systemHops(system, route.fromSystemId), systemHops(system, route.toSystemId)) <= 1;
            assert.equal(!!passageRumour(save, id, regular), nearby, route.id + ' at ' + id);
        }
        ui.dockLocation = MISSION_LOCATION_IDS.find(id => LOCATIONS[id].systemId === route.discovery.systemId);
        const person = regular;
        assert.ok(ui.dialogueTopics(person).some(topic => topic.id === 'rumour'));
        for (const lang of ['en','de']) {
            setLanguage(lang);
            save.world.npcMemory[person.id] = {topics:{rumour:0}};
            const answer = ui.dialogueResponse(person, 'rumour').text;
            save.world.npcMemory[person.id].topics.rumour++;
            assert.notEqual(ui.dialogueResponse(person, 'rumour').text, answer);
        }
        save.world.discoveredRouteIds.push(route.id);
        assert.ok(!ui.dialogueTopics(person).some(topic => topic.id === 'rumour'));
    }
});

test('story cast never offer dock rumours at any port or tutorial step', () => {
    const save = createNewSave(830, {tutorial:true});
    const ui = Object.create(GameUI.prototype);
    ui.save = save;
    const quest = getTutorialQuest(save);
    quest.flags.gateOpen = true;
    const story = new Map(LOCATIONS.helix.people.map(person => [person.id, person]));
    for (const step of Object.keys(TUTORIAL_STEPS)) {
        quest.stepId = step;
        for (const port of DOCK_LOCATION_IDS) {
            for (const person of [...tutorialPeople(save, port), ...(LOCATIONS[port].people ?? []).filter(p => p.story)])
                story.set(person.id, person);
        }
    }
    assert.ok(story.has('mara-vek') && story.has('rin-vek') && story.has('paul'));
    for (const step of [...Object.keys(TUTORIAL_STEPS), 'skipped']) {
        quest.stepId = step;
        quest.flags.skipped = step === 'skipped';
        for (const port of DOCK_LOCATION_IDS) {
            ui.dockLocation = port;
            for (const person of story.values()) {
                assert.equal(ui.dialogueTopics(person).some(topic => topic.id === 'rumour'), false,
                    person.id + ' at ' + port + ' during ' + step);
            }
        }
    }
});

test('each eligible board has at most one seeded chart offer and filters stale postings', () => {
    const save = createNewSave(917);
    for (const id of MISSION_LOCATION_IDS) {
        for (const chart of generateMissionOffers(id, save).filter(m => m.kind === 'chart')) {
            const route = passages.find(r => r.id === chart.routeId);
            assert.ok([route.fromSystemId,route.toSystemId].includes(LOCATIONS[id].systemId));
            assert.equal(LOCATIONS[chart.destination].systemId, route.discovery.systemId);
        }
    }
    let count = 0, cached;
    for (let cycle = 0; cycle < 300; cycle++) {
        const charts = generateMissionOffers(port, save, 7, cycle).filter(m => m.kind === 'chart');
        assert.ok(charts.length <= 1);
        if (charts.length) { count++; cached = charts[0]; }
        assert.deepEqual(charts, generateMissionOffers(port, save, 7, cycle).filter(m => m.kind === 'chart'));
    }
    assert.ok(count > 75 && count < 125, String(count));
    save.world.offers[port] = [cached];
    save.world.discoveredRouteIds.push(routeId);
    assert.equal(acceptMission(save, port, cached.id).ok, false);
    const ui = Object.create(GameUI.prototype);
    Object.assign(ui, {save, dockLocation:port});
    assert.deepEqual(ui.missionBoardSource('available'), []);
    const closed = createNewSave(917, {tutorial:true});
    assert.equal(passageRumour(closed, 'helix', regular), undefined);
    for (let cycle = 0; cycle < 30; cycle++)
        assert.ok(!generateMissionOffers('helix', closed, 7, cycle).some(m => m.kind === 'chart'));
});
