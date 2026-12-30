import test from 'node:test';
import assert from 'node:assert/strict';
import {career} from '../helpers/crew.mjs';
import {createNewSave} from '../../src/game/save.js';
import {scenes, createCombatStart, isolateCombat, stageCombat} from '../../src/game/combatScenes.js';
import {seededRandom} from '../../src/game/random.js';
import {flyAftermath} from '../../src/game/combatAftermath.js';
import {isTutorialActive} from '../../src/game/tutorialCampaign.js';
import {checkpointEjections} from '../../src/game/careerEjection.js';

const actions = {pitch:0, yaw:0, roll:0}, STEP = 1/60;
const scene = scenes.find(d => d.id === 'aftermath');

function sky(staged = false) {
    Math.random = seededRandom(718);
    const start = createCombatStart(scene, 718), s = career(start.save);
    isolateCombat(s, start);
    Object.assign(s.renderer, {crucibleView:null, minefieldArt:null, thunderhead:null, locationMeshes:new Map(), camera:null});
    s.streaks = [];
    s.beams = new Set();
    s.renderer.spawnHyperdriveStreak = (...args) => s.streaks.push(args);
    s.renderer.showCombatBeam = id => s.beams.add(id);
    if (staged) return {s, ...stageCombat(s, start).aftermath};
    s.updateActiveInstance(true);
    s.resetPlayerInterpolation(true);
    s.save.world.inspectionHoldUntil = Infinity;
    return {s};
}
function pilot(s, role, point, over = {}, who = {tier:'veteran', temperament:'steady'}) {
    const p = s.save.player.position;
    const ship = s.spawnShip(role, point.map((v,i) => v + p[i]), undefined, undefined, who, {placed:true});
    return Object.assign(ship, {shield:0, velocity:[0,0,0], lastCombatShotAt:s.save.world.time, ...over});
}
function fly(s, seconds, each) {
    for (let i = 0; i < seconds * 60; i++) {
        s.updateSimulation(STEP, actions);
        if (each?.(i * STEP)) return i * STEP;
    }
}
const podPoint = (s, pod) => s.pickupStore.getPos(pod.slot, s.tmpA).toArray();
const gap = (a, b) => Math.hypot(...a.map((v,i) => v - b[i]));

test('a comrade flies to the pod, takes it aboard and never appears beside it', () => {
    const {s} = sky(), lost = pilot(s, 'patrol', [60,0,-520], {hull:20}), mate = pilot(s, 'patrol', [-160,0,-620]);
    const pod = s.ejectPilot(lost, 'raider');
    assert.equal(pod.faction, 'concord');
    assert.ok(!pod.playerClaim);
    const credits = s.save.player.credits, last = [...mate.position];
    const at = fly(s, 40, () => {
        assert.ok(gap(mate.position, last) < 3, 'moves under its own power');
        mate.position.forEach((v,i) => { last[i] = v; });
        return !s.pickups.includes(pod);
    });
    assert.ok(at > 4 && at < 35, String(at));
    assert.ok(s.beams.has('rescue-' + mate.id));
    assert.equal(s.streaks.length, 0, 'taken aboard, not jumped away');
    assert.equal(s.save.player.credits, credits);
    assert.ok(mate.hull > 0);
});
test('the pod of a pilot the player shot down stays the player\'s to claim', () => {
    const {s} = sky(), lost = pilot(s, 'pirate', [60,0,-520], {hull:20, bountyValue:1000}), mate = pilot(s, 'pirate', [-160,0,-620], {hostile:false});
    const pod = s.ejectPilot(lost, 'player');
    assert.ok(pod.playerClaim && pod.bonus > 0);
    fly(s, 30, () => { mate.targetId = undefined; assert.notEqual(mate.aftermath?.goalId, pod.id); });
    assert.ok(s.pickups.includes(pod));
});
test('a rescuer holds off while the pilot has the pod locked, then finishes the job', () => {
    const {s} = sky(), lost = pilot(s, 'patrol', [60,0,-520], {hull:20}), mate = pilot(s, 'patrol', [-160,0,-620]);
    const pod = s.ejectPilot(lost, 'raider');
    fly(s, 20, () => mate.aftermath?.phase === 'rescue');
    assert.equal(mate.aftermath.goalId, pod.id);
    s.save.player.currentTargetId = pod.id;
    fly(s, 6);
    assert.ok(s.pickups.includes(pod));
    assert.ok(gap(mate.position, podPoint(s, pod)) > 25);
    s.save.player.currentTargetId = undefined;
    assert.ok(fly(s, 30, () => !s.pickups.includes(pod)) !== undefined);
});
test('one pilot takes the pod while another looks at the wreck and leaves its cargo alone', () => {
    const {s} = sky(), lost = pilot(s, 'patrol', [60,0,-520], {hull:20});
    const mates = [pilot(s, 'patrol', [-160,0,-620]), pilot(s, 'patrol', [220,30,-600])];
    s.ejectPilot(lost, 'raider');
    s.spawnPickup('water', [100,0,-540].map((v,i) => v + s.save.player.position[i]), 'combat', 2, true);
    const loot = s.pickups.at(-1), quantity = loot.quantity, hull = lost.hull;
    let together = 0, looked = false;
    fly(s, 60, () => {
        const goals = mates.map(m => m.aftermath?.goalId).filter(Boolean);
        if (goals.length === 2 && goals[0] === goals[1]) together++;
        looked ||= mates.some(m => m.aftermath?.phase === 'inspect');
    });
    assert.equal(together, 0);
    assert.ok(looked);
    assert.equal(lost.hull, hull);
    assert.ok(s.pickups.includes(loot) && loot.quantity === quantity);
});
test('a badly hurt survivor flies clear and leaves by the visible jump', () => {
    const {s} = sky(), hurt = pilot(s, 'patrol', [0,0,-500], {}), from = [...hurt.position];
    hurt.hull = hurt.maxHull * .2;
    let jumpAt, spooled;
    fly(s, 40, t => {
        if (hurt.breakOffAt && !spooled) { spooled = t; jumpAt = [...hurt.position]; }
        return hurt.hull <= 0;
    });
    assert.ok(spooled > 6);
    assert.ok(gap(jumpAt, from) > 300);
    assert.equal(s.streaks.length, 1);
    assert.ok(!s.ships.includes(hurt) || hurt.hull <= 0);
});
test('survivors close up on the senior pilot and then return to their own task', () => {
    const {s} = sky(), lead = pilot(s, 'patrol', [0,0,-600], {}, {tier:'ace', temperament:'steady'});
    const wing = [pilot(s, 'patrol', [420,0,-700]), pilot(s, 'patrol', [-380,60,-560])];
    let formed = Infinity;
    fly(s, 60, () => {
        if (wing.every(w => w.aftermath?.lead === lead)) formed = Math.min(formed, Math.max(...wing.map(w => gap(w.position, lead.position))));
    });
    assert.ok(formed < 170, String(formed));
    for (const ship of [lead, ...wing]) {
        assert.equal(ship.aftermath.phase, undefined);
        assert.ok(ship.destination || ship.task, 'the ordinary task is flying again');
    }
    fly(s, 5);
    assert.equal(lead.aftermath.phase, undefined, 'one fight has one aftermath');
});
test('fighting comes first and the pod goes to whoever can still reach it', () => {
    const {s} = sky(), lost = pilot(s, 'patrol', [60,0,-520], {hull:20}), mate = pilot(s, 'patrol', [-160,0,-620]);
    const pod = s.ejectPilot(lost, 'raider');
    fly(s, 20, () => mate.aftermath?.phase === 'rescue');
    const raider = pilot(s, 'pirate', [-300,0,-1000], {shield:200});
    mate.targetId = raider.id;
    fly(s, 2);
    assert.equal(mate.targetId, raider.id);
    assert.ok(s.pickups.includes(pod));
});
test('nobody sees a pod through rock', () => {
    const {s} = sky(), lost = pilot(s, 'patrol', [60,0,-520], {hull:20}), mate = pilot(s, 'patrol', [-160,0,-620]);
    const pod = s.ejectPilot(lost, 'raider');
    s.lineBlocked = () => true;
    fly(s, 20, () => assert.notEqual(mate.aftermath?.phase, 'rescue'));
    assert.ok(s.pickups.includes(pod));
});
test('scripted actors, waves, fleets, Arena and the tutorial keep their own endings', () => {
    const staged = () => {
        const {s} = sky();
        return {s, mate:pilot(s, 'patrol', [-160,0,-620])};
    };
    const {s:plain, mate:free} = staged();
    assert.equal(flyAftermath(plain, free, STEP), true);
    for (const flag of ['missionId','encounterId','nestId','fleetId','storyRole','convoyEscape','distressActor','schedule','crewPilot','returningCaptain','explorationGroup']) {
        const {s, mate} = staged();
        mate[flag] = 'x';
        assert.equal(flyAftermath(s, mate, STEP), false, flag);
    }
    for (const mode of ['arena','waveOwner','liveFleet','activeRace','squad']) {
        const {s, mate} = staged();
        s[mode] = {};
        assert.equal(flyAftermath(s, mate, STEP), false, mode);
    }
    const {s:lesson, mate:tutor} = staged();
    lesson.save.quests = createNewSave(1, {tutorial:true}).quests;
    assert.ok(isTutorialActive(lesson.save));
    assert.equal(flyAftermath(lesson, tutor, STEP), false);
    const {s:story,mate:patrol} = staged();
    story.save.story.ch1={step:4};
    assert.equal(flyAftermath(story,patrol,STEP),false);
    const {s:calm, mate:idle} = staged();
    idle.lastCombatShotAt = undefined;
    assert.equal(flyAftermath(calm, idle, STEP), false, 'a patrol that never fought just patrols');
});
test('reinforcements stay for the rescue but not for long', () => {
    const {s} = sky(), lost = pilot(s, 'patrol', [60,0,-520], {hull:20}), mate = pilot(s, 'patrol', [-160,0,-620], {backup:true});
    const pod = s.ejectPilot(lost, 'raider'), began = s.save.world.time;
    s.backupClearAt = began + 5;
    fly(s, 60);
    assert.ok(!s.pickups.includes(pod));
    assert.ok((s.backupClearAt ?? 0) <= began + 45, String(s.backupClearAt - began));
});
test('a veteran pirate taken aboard is remembered once, and pods outlive a reload with their owner', () => {
    const {s} = sky(), lost = pilot(s, 'pirate', [60,0,-520], {hull:20, bountyValue:1000});
    const mate = pilot(s, 'pirate', [-160,0,-620]);
    const pod = s.ejectPilot(lost, 'patrol');
    assert.ok(!pod.playerClaim);
    checkpointEjections(s);
    assert.equal(s.save.world.ejections.pods[0].faction, 'pirates');
    const credits = s.save.player.credits, resolve = s.resolveShipTarget;
    s.resolveShipTarget = function(ship, ...args) { return ship === mate ? undefined : resolve.call(this, ship, ...args); };
    fly(s, 45, () => !s.pickups.includes(pod));
    assert.ok(!s.pickups.includes(pod));
    assert.equal(s.save.player.credits, credits);
    const rival = s.save.world.rival;
    assert.equal(rival?.callsign, lost.name);
    fly(s, 3);
    assert.equal(s.save.world.rival, rival);
});
test('an unclaimed pod leaves through its own jump ripple', () => {
    const {s} = sky(), lost = pilot(s, 'patrol', [60,0,-520], {hull:20}), pod = s.ejectPilot(lost, 'raider');
    pod.life = 2;
    fly(s, 3);
    assert.ok(!s.pickups.includes(pod));
    assert.equal(s.streaks.length, 1);
});
test('the staged playtest shows a rescue, a withdrawal and drifting hulls', () => {
    const {s, survivors, lost, raiders} = sky(true), phases = new Set(), start = [lost, ...raiders].map(h => [...h.position]);
    assert.equal(s.pickups.filter(p => p.source === 'escapePod').length, 3);
    fly(s, 45, () => { for (const h of survivors) if (h.aftermath?.phase) phases.add(h.aftermath.phase); });
    for (const phase of ['settle','rescue','inspect','withdraw']) assert.ok(phases.has(phase), phase);
    [lost, ...raiders].forEach((h, i) => { assert.ok(h.derelict && h.hull > 0); assert.ok(gap(h.position, start[i]) > 3); });
    assert.ok(survivors[2].hull <= 0);
});
