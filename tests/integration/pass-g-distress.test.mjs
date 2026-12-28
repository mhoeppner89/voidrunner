import test from 'node:test';
import assert from 'node:assert/strict';
import {changeVoyage,nearbyCaptain} from '../../src/game/captains.js';
import {portWire} from '../../src/game/portWire.js';
import {career} from '../helpers/crew.mjs';
import {hydrateSave, saveGame, SAVE_KEY} from '../../src/game/save.js';
import {scenes, createCombatStart, isolateCombat} from '../../src/game/combatScenes.js';
import {LOCATIONS, marketLocationIdsForSystem} from '../../src/game/data.js';
import {setLanguage} from '../../src/game/i18n.js';
import {marketPrice} from '../../src/game/economy.js';
import {distressDialogue, distressJournal, distressObjective, distressOutcomeText, normalizeDistress} from '../../src/game/distressData.js';
import {SITUATIONS, SITUATION_ENDINGS, CORE_SECONDS, POD_AIR_SECONDS, PRIZE_SECONDS, SILENCE_REWARD, falseClaimant, harborCrew, normalizeScene, situationEnding} from '../../src/game/distressSituations.js';

const template = scenes.find(d => d.id === 'jettison' && d.kind === 'call');
function open(save, language = 'en') {
    const fixture = createCombatStart(template, 718), s = career(save ?? fixture.save);
    setLanguage(language);
    isolateCombat(s, fixture);
    s.hails = [];
    s.reports = [];
    s.ui.showStoryLine = (name, text, tone, id) => {if (id) s.hails.push({name, text});};
    s.onDistressOutcome = report => s.reports.push(report);
    // Radio lines, sensor readings and events, in the order the pilot gets them.
    s.heard = [];
    s.ui.showPilotLine = (name, text) => s.heard.push(name + ': ' + text);
    for (const key of ['pushSensor', 'pushEvent']) s.ui[key] = text => s.heard.push(text);
    s.save.world.deeds = save?.world.deeds ?? [];
    return s;
}
function start(situation, seed = 718, language) {
    const s = open(undefined, language), {variant, setup} = SITUATIONS[situation];
    assert.ok(s.debugStartDistress(variant, setup, {situation, seed, distance: 900}));
    s.save.world.distress.active.progress.briefedAt = s.save.world.time + 1e-6;
    return s;
}
const active = s => s.save.world.distress.active;
const tick = (s, seconds) => {for (let i = 0; i < Math.round(seconds * 60); i++) s.updateSimulation(1 / 60, {throttleSet: 0});};
const last = s => s.save.world.distress.history[0];
const nodes = s => distressDialogue(active(s).id, s.save).nodes;
const card = s => nodes(s).main;
const replies = node => node.choices.map(c => c.distressChoice ?? '>' + c.next);
const options = s => replies(card(s));
const crates = s => Object.values(s.save.world.combatWrecks).filter(w => /-c\d$/.test(w.id));
const raiders = s => s.ships.filter(h => h.distressRole === 'pirate' && h.hull > 0 && h.hostile && !h.breakOffAt);
function move(s, position, offset = 0) {
    const p = s.save.player;
    p.position = [...position];
    p.position[0] += offset;
    p.velocity.fill(0);
    p.throttle = 0;
    s.resetPlayerInterpolation(true);
}
function sturdy(s) {
    s.save.player.hull = 1e5;
    s.save.player.shield = 1e5;
}
function pod(s, key) {
    return s.pickups.find(p => p.distressPod === key && p.life > 0);
}
function fetchPod(s, key) {
    const at = s.pickupStore.getPos(pod(s, key).slot, s.tmpP0).toArray();
    move(s, at);
    tick(s, .7);
}
function reload(s) {
    s.snapshotDistressActors(active(s));
    const storage = new Map();
    window.localStorage = {getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v)};
    assert.ok(saveGame(s.save));
    const next = open(hydrateSave(JSON.parse(storage.get(SAVE_KEY))));
    tick(next, .6);
    return next;
}
function clearRaiders(s, seconds = 90) {
    for (let i = 0; i < seconds * 2 && active(s); i++) {
        for (const h of raiders(s)) s.destroyShip(h, 'player');
        sturdy(s);
        tick(s, .5);
    }
}

// ----------------------------------------------------------- Cold Harbor
test('Cold Harbor · cutting the engineer free and fetching the pod saves both', () => {
    let s = start('behind-bulkhead');
    assert.deepEqual(options(s), ['>voices', 'decline']);
    assert.deepEqual(replies(nodes(s).voices), ['strip', 'cut']);
    assert.equal(crates(s).length, 2);
    assert.ok(s.chooseDistress('cut').ok);
    assert.equal(s.chooseDistress('cut').ok, false);
    assert.match(distressObjective(active(s), s.save)[1], /^Blast in 1:30 · Close to 150 km$/);
    move(s, active(s).position, 90);
    s.save.player.velocity[0] = 60;
    assert.match(distressObjective(active(s), s.save)[1], /Slow to 90 km\/s/);
    s.save.player.velocity[0] = 0;
    tick(s, 6);
    assert.match(distressObjective(active(s), s.save)[1], /Opening door/);
    const work = active(s).scene.work;
    assert.ok(work >= 5 && work <= 7, String(work));
    s = reload(s);
    assert.ok(active(s).scene.work >= work);
    assert.ok(pod(s, 'passenger'));
    assert.equal(active(s).scene.air, active(s).scene.until - CORE_SECONDS + POD_AIR_SECONDS);
    move(s, active(s).position, 90);
    tick(s, 8);
    assert.ok(active(s).scene.freed && pod(s, 'engineer'));
    fetchPod(s, 'engineer');
    assert.match(card(s).text,/last pod/);
    fetchPod(s, 'passenger');
    assert.match(card(s).text,/Both survivors are aboard/);
    const {engineer, passenger} = harborCrew(active(s));
    assert.ok(s.heard.some(line => line.startsWith(engineer + ': Next time') && line.includes(passenger)));
    assert.match(distressObjective(active(s), s.save)[1], /600 km/);
    assert.equal(s.save.player.sealedCargo.filter(c => c.missionId.startsWith('distress-survivor-')).length, 2);
    move(s, active(s).position, 1500);
    const hull = s.save.player.hull;
    tick(s, CORE_SECONDS);
    assert.equal(active(s), null);
    assert.equal(s.save.player.hull, hull);
    assert.equal(last(s).ending, 'crew-freed');
    assert.equal(s.reports.length, 1);
    assert.deepEqual(s.reports[0].rescued.map(p => p.role), ['engineer', 'crew']);
    assert.notEqual(s.reports[0].rescued[0].name, s.reports[0].rescued[1].name);
    assert.ok(LOCATIONS[s.reports[0].locationId]);
    assert.equal(Object.values(s.save.world.combatWrecks).filter(w => w.name === 'Cold Harbor').length, 0);
    assert.equal(s.save.world.deeds.at(-1).kind, 'rescue');
});

test('Cold Harbor · the chosen rescue order is reflected in the target, instructions and save', () => {
    let s = start('behind-bulkhead');
    assert.ok(s.chooseDistress('strip').ok);
    assert.equal(s.save.player.currentTargetId, pod(s,'passenger').id);
    assert.match(distressObjective(active(s), s.save)[1], /Collect the drifting pod/);
    assert.match(card(s).text, /drifting pod first/);
    fetchPod(s,'passenger');
    assert.equal(s.save.player.currentTargetId, 'wreck-distress-' + active(s).id);
    assert.match(distressObjective(active(s), s.save)[0], /150 km/);
    s = reload(s);
    assert.equal(active(s).scene.passenger,'saved');
    assert.match(card(s).text, /open the door/);
});

test('Cold Harbor · the pod says it is fine until the pilot gets close or the air runs low', () => {
    let s = start('behind-bulkhead');
    const {engineer, passenger} = harborCrew(active(s)), {voices} = nodes(s);
    assert.notEqual(engineer, passenger);
    assert.match(voices.text, new RegExp(passenger + ': “It was not'));
    s.chooseDistress('strip');
    assert.doesNotMatch(distressObjective(active(s), s.save)[1], /Pod air/);
    move(s, s.pickupStore.getPos(pod(s, 'passenger').slot, s.tmpP0).toArray(), 200);
    tick(s, .7);
    assert.ok(s.heard.some(line => /pod is losing air. About 60 seconds/.test(line)));
    assert.match(distressObjective(active(s), s.save)[1], /Pod air [01]:\d\d · Collect the drifting pod/);

    s = start('behind-bulkhead');
    s.chooseDistress('cut');
    move(s, active(s).position, 90);
    tick(s, 13);
    fetchPod(s, 'engineer');
    // Stay on the side of the wreck away from the pod.
    const {position} = active(s), at = s.pickupStore.getPos(pod(s, 'passenger').slot, s.tmpP0).toArray();
    move(s, position.map((v, i) => v - (at[i] - v) * .5));
    active(s).scene.leak = undefined;
    tick(s, 27);
    assert.ok(s.heard.some(line => line === passenger + ': Okay, I lied. I’m almost out of air.'));
    tick(s, 21);
    assert.equal(active(s).scene.passenger, 'lost');
    assert.equal(pod(s, 'passenger'), undefined);
    assert.match(card(s).text, /^Stay at least 600 km/);
    s = reload(s);
    assert.equal(pod(s, 'passenger'), undefined);
    move(s, active(s).position, 1500);
    tick(s, 35);
    assert.equal(last(s).ending, 'engineer-freed');
    assert.deepEqual(last(s).rescued.map(p => p.role), ['engineer']);
});

test('Cold Harbor · reloading between pickup and the next check keeps the right survivor', () => {
    let s = start('behind-bulkhead');
    s.chooseDistress('cut');
    move(s, active(s).position, 90);
    tick(s, 13);
    s.collectPickup(pod(s,'engineer'));
    assert.equal(active(s).scene.engineer, 'saved');
    s = reload(s);
    assert.ok(pod(s,'passenger'));
    assert.equal(pod(s,'engineer'),undefined);
});

test('Cold Harbor · taking the cargo starts the clock, and staying too close hurts', () => {
    const s = start('behind-bulkhead');
    move(s, crates(s)[0].position);
    tick(s, 1);
    assert.equal(s.save.player.cargo.electronics, 1);
    assert.ok(active(s).scene.until);
    fetchPod(s, 'passenger');
    move(s, active(s).position, 200);
    tick(s, active(s).scene.until - s.save.world.time - 1);
    s.save.player.shield = 0;
    s.save.player.hull = 200;
    tick(s, 2);
    assert.ok(s.save.player.hull < 200 && s.save.player.hull > 130, String(s.save.player.hull));
    assert.equal(last(s).ending, 'pod-saved');
    assert.equal(last(s).outcome, 'rescued');
    assert.equal(crates(s).length, 0);
});

test('Cold Harbor · walking away before the clock is an ordinary refusal', () => {
    const s = start('behind-bulkhead');
    s.chooseDistress('decline');
    assert.equal(last(s).outcome, 'declined');
    assert.equal(last(s).ending, undefined);
    assert.equal(crates(s).length, 0);
    assert.ok(!s.pickups.some(p => p.distressPod && p.life > 0));
});

// --------------------------------------------------------------- Lantern
test('Lantern · dumped ore draws looters who leave with it, and each crate costs 500', () => {
    const s = start('dump-ore');
    assert.deepEqual(options(s), ['help', '>ore', 'decline']);
    assert.deepEqual(replies(nodes(s).ore), ['dump', 'help']);
    assert.doesNotMatch(JSON.stringify(nodes(s)), /500|\bcr\b/);
    assert.ok(s.chooseDistress('dump').ok);
    assert.equal(crates(s).length, 4);
    move(s, active(s).position, 2200);
    let gone = 0;
    for (let i = 0; i < 160 && !gone; i++) {
        for (const h of s.ships) if (h.distressRole !== 'pirate') h.hull = h.maxHull;
        sturdy(s);
        tick(s, .5);
        gone = 4 - crates(s).length;
    }
    assert.equal(gone, 1, 'one looter reaches one crate');
    const looter = s.ships.find(h => h.distressOre);
    assert.ok(looter.breakOffAt > s.save.world.time);
    tick(s, 4.5);
    assert.ok(!s.ships.includes(looter));
    const before = s.save.player.credits;
    for (let i = 0; i < 120 && active(s); i++) {
        for (const h of s.ships) if (h.distressEventId && h.distressRole !== 'pirate') h.hull = h.maxHull;
        for (const h of raiders(s)) s.destroyShip(h, 'player');
        sturdy(s);
        tick(s, .5);
    }
    assert.equal(last(s).outcome, 'rescued');
    assert.equal(last(s).ending, 'ore-lost');
    assert.equal(last(s).reward, 2500);
    assert.ok(s.heard.some(line => /lost some of its ore. · 2,500/.test(line)));
    assert.ok(s.save.player.credits >= before + 2500);
    assert.deepEqual(s.reports[0].rescued.map(p => p.name), ['Ada Fenn', 'Bo Tamsen']);
    assert.equal(s.reports[0].rescued[0].vessel, 'Hearthward');
});

test('Lantern · a looter shot down gives the crate back', () => {
    const s = start('dump-ore');
    s.chooseDistress('dump');
    move(s, active(s).position, 2200);
    let looter;
    for (let i = 0; i < 160 && !looter; i++) {
        sturdy(s);
        tick(s, .5);
        looter = s.ships.find(h => h.distressOre);
    }
    assert.equal(crates(s).length, 3);
    s.destroyShip(looter, 'player');
    assert.equal(crates(s).length, 4);
});

test('Lantern · the ordinary answer never drops ore', () => {
    const s = start('dump-ore');
    s.chooseDistress('help');
    clearRaiders(s);
    assert.equal(last(s).outcome, 'rescued');
    assert.equal(last(s).ending, undefined);
    assert.equal(last(s).situation, 'dump-ore');
});

test('Lantern · a freighter that takes too much fire drops its own ore', () => {
    const s = start('dump-ore');
    s.chooseDistress('help');
    move(s, active(s).position, 2200);
    const ship = s.ships.find(h => h.distressActor === 'lantern-2');
    for (const h of s.ships) if (h.distressRole !== 'pirate') h.hull = h.maxHull;
    tick(s, .6);
    assert.equal(crates(s).length, 0);
    ship.hull = ship.maxHull * .4;
    tick(s, .6);
    assert.equal(crates(s).length, 2);
    assert.ok(s.heard.some(line => line.startsWith('Bo Tamsen: ') && /dropping the ore/.test(line)));
    assert.match(distressObjective(active(s), s.save)[1], /Ore crates 2\/2/);
    tick(s, 2);
    assert.equal(active(s).scene.ore, 2, 'only once');
    for (const h of s.ships) if (h.distressEventId && h.distressRole !== 'pirate') h.hull = h.maxHull;
    clearRaiders(s);
    assert.equal(last(s).ending, 'ore-kept');
    assert.equal(last(s).reward, 3000);
});

// ----------------------------------------------------------- Bright Mercy
const mercy = s => s.ships.find(h => h.distressActor === 'mercy' && h.hull > 0);
function lookOver(s) {
    assert.ok(s.chooseDistress('approach').ok);
    assert.equal(s.save.player.currentTargetId, mercy(s).id);
    tick(s, .7);
    assert.ok(!active(s).scene.seen, 'the scanner cannot read her from out here');
    move(s, mercy(s).position, 420);
    tick(s, 1.5);
    assert.ok(active(s).scene.seen && !active(s).progress.exposed);
    assert.equal(s.hails.at(-1).name, 'Bright Mercy');
}
test('Bright Mercy · a close scan shows who is aboard, and the pilot talks before anyone shoots', () => {
    let s = start('prize-crew');
    assert.deepEqual(options(s), ['>drive', 'approach', 'decline']);
    lookOver(s);
    assert.match(card(s).text, /Three people are locked in the hold. All the escape pods are missing/);
    assert.deepEqual(options(s), ['>offer', 'decline']);
    assert.deepEqual(replies(nodes(s).offer), ['fight', 'release']);
    assert.match(nodes(s).offer.text, /in an escape pod/);
    s = reload(s);
    assert.ok(active(s).scene.seen && !mercy(s).hostile);
    assert.ok(s.chooseDistress('fight').ok);
    assert.ok(mercy(s).hostile);

    s = start('prize-crew');
    lookOver(s);
    assert.ok(s.chooseDistress('release').ok);
    assert.equal(s.chooseDistress('release').ok, false);
    assert.deepEqual(options(s), ['close']);
    tick(s, 3.5);
    assert.ok(!mercy(s) && !active(s));
    assert.equal(last(s).ending, 'prize-escaped');
    assert.equal(raiders(s).length, 0);
    assert.ok(s.heard.some(line => /No escape pod came out/.test(line)));

    s = start('prize-crew');
    lookOver(s);
    s.chooseDistress('decline');
    assert.equal(last(s).ending, 'prize-escaped');
});

test('Bright Mercy · coming too close springs the trap without a word', () => {
    const s = start('prize-crew');
    s.chooseDistress('approach');
    s.save.player.currentTargetId = undefined;
    move(s, mercy(s).position, 200);
    tick(s, .7);
    assert.ok(active(s).progress.exposed && mercy(s).hostile);
});

test('Bright Mercy · breaking the prize crew returns the ship, and pays once the raiders are gone', () => {
    let s = start('prize-crew');
    assert.doesNotMatch(JSON.stringify(card(s)), /60%|pirates|hijack/i, 'the trap does not give itself away');
    assert.ok(s.chooseDistress('scan').ok);
    assert.ok(mercy(s).hostile && mercy(s).authorizedTarget);
    assert.match(card(s).mission.rows[0].value, /Three hostages.*Stop firing at 60%/);
    s = reload(s);
    assert.ok(mercy(s).hostile);
    s.damageShip(mercy(s), mercy(s).shield + mercy(s).maxHull * .45, 'player', mercy(s).position);
    tick(s, .1);
    assert.equal(active(s).scene.state, 'freed');
    assert.equal(mercy(s).hostile, false);
    assert.match(card(s).text,/crew has its ship back/);
    assert.ok(!options(s).includes('fight'));
    assert.equal(s.pickups.filter(p => p.source === 'escapePod' && p.bonus === 300).length, 1);
    assert.ok(active(s), 'the raiders are still out there');
    clearRaiders(s);
    assert.equal(last(s).ending, 'prize-freed');
    assert.equal(last(s).reward, 1100);
    assert.deepEqual(s.reports[0].rescued.map(p => [p.name, p.voiceId]), [['Leonie Marsh', undefined]]);
});

test('Bright Mercy · she jumps when the time is up and stays gone after a reload', () => {
    let s = start('prize-crew');
    s.chooseDistress('expose');
    for (let i = 0; i < PRIZE_SECONDS + 2; i++) {sturdy(s); tick(s, 1);}
    assert.ok(!mercy(s));
    assert.equal(active(s).scene.state, 'gone');
    s = reload(s);
    assert.ok(!mercy(s));
    clearRaiders(s);
    assert.equal(last(s).ending, 'prize-escaped');
    assert.equal(last(s).reward, 0);
});

test('Bright Mercy · shooting her down kills the crew and costs standing', () => {
    const s = start('prize-crew');
    s.chooseDistress('scan');
    const before = s.save.player.reputation.concord;
    s.destroyShip(mercy(s), 'player');
    clearRaiders(s);
    assert.equal(last(s).ending, 'prize-destroyed');
    assert.ok(s.save.player.reputation.concord < before);
    assert.equal(last(s).rescued, undefined);
});

// ------------------------------------------------------- Meridian Spindle
function probe(s) {
    assert.deepEqual(options(s), ['>accounts', 'probe', 'decline']);
    assert.ok(s.chooseDistress('probe').ok);
    move(s, active(s).position, 250);
    for (let i = 0; i < 20 && !active(s).scene.seen; i++) tick(s, .5);
    assert.ok(active(s).scene.seen, 'the ordinary scan reads the wreck');
    assert.equal(s.hails.at(-1).name, 'Meridian Spindle');
    assert.ok(card(s).silent);
}
function inspect(s) {
    probe(s);
    assert.deepEqual(options(s), ['>beacon', 'closer', 'decline']);
    assert.deepEqual(replies(nodes(s).beacon), ['closer', '>judge']);
    assert.ok(s.chooseDistress('closer').ok);
    assert.match(distressObjective(active(s), s.save)[1], /Close to 150 km/);
    move(s, active(s).position, 120);
    tick(s, .7);
    assert.ok(active(s).scene.close);
    assert.equal(s.hails.length, 2);
    assert.deepEqual(options(s), ['>marrow', '>gannet', 'decline']);
}
test('Marrow and Gannet · a close look at the hull settles it without a shot', () => {
    let s = start('false-claim');
    probe(s);
    for (const choice of ['show', 'sell']) assert.equal(s.chooseDistress(choice).ok, false, 'one reading is not proof');
    s = start('false-claim');
    inspect(s);
    s = reload(s);
    const before = s.save.player.credits;
    assert.ok(s.chooseDistress('show').ok);
    assert.equal(s.save.player.credits - before, 1100);
    assert.equal(last(s).ending, 'claim-proven');
    assert.equal(s.chooseDistress('show').ok, false);
});

test('Marrow and Gannet · the evidence names a liar on both sides, by seed', () => {
    const liars = new Set();
    for (let seed = 1; seed < 20; seed++) liars.add(falseClaimant({seed}));
    assert.equal(liars.size, 2);
});

test('Marrow and Gannet · both stories hold up until the hull is read, and only a liar offers money', () => {
    const seen = new Map();
    try {
        for (let seed = 1; seed <= 20 && seen.size < 2; seed++) {
            const s = start('false-claim', seed), liar = falseClaimant(active(s)), honest = liar === 'marrow' ? 'gannet' : 'marrow';
            if (seen.has(liar)) continue;
            seen.set(liar, nodes(s).accounts.text);
            inspect(s);
            for (const lang of ['en', 'de']) {
                setLanguage(lang);
                const all = nodes(s), offer = lang === 'en' ? /eighteen hundred/ : /achtzehnhundert/;
                assert.equal(SILENCE_REWARD, 1800);
                assert.match(all[liar].text, offer);
                assert.doesNotMatch(all[honest].text, offer);
                assert.match(all[liar].text, lang === 'en' ? /chase \w+ off/ : /selbst verjagen/, 'the pilot knows silence means a fight');
                assert.deepEqual(replies(all[liar]), ['show', 'sell', 'negotiate']);
                assert.deepEqual(replies(all[honest]), ['>' + liar, 'show']);
                assert.match(all.main.text, liar === 'marrow' ? /4417.*4417|4417/ : /4471.*4417/);
            }
            setLanguage('en');
        }
        assert.equal(seen.size, 2);
        assert.equal(seen.get('marrow'), seen.get('gannet'), 'the opening stories give nothing away');
    } finally {setLanguage('en');}
});

test('Marrow and Gannet · silence pays more and means fighting the honest crew', () => {
    const s = start('false-claim');
    inspect(s);
    const before = s.save.player.reputation.independents, liar = falseClaimant(active(s));
    assert.ok(s.chooseDistress('sell').ok);
    assert.equal(s.save.player.reputation.independents, before - 4);
    const honest = s.ships.find(h => h.distressActor === (liar === 'marrow' ? 'gannet' : 'marrow'));
    assert.ok(honest.hostile);
    s.destroyShip(honest, 'player');
    clearRaiders(s);
    assert.equal(last(s).ending, 'claim-sold');
    assert.equal(last(s).reward, 1800);
});

test('Marrow and Gannet · a shot takes a side, and a split needs no proof', () => {
    let s = start('false-claim');
    const gannet = s.ships.find(h => h.distressActor === 'gannet');
    s.damageShip(gannet, 5, 'player', gannet.position, {}, undefined, true);
    assert.equal(active(s).progress.side, 'side-a');
    assert.ok(gannet.hostile);
    assert.ok(!active(s).progress.betrayed);
    s.destroyShip(gannet, 'player');
    clearRaiders(s);
    assert.equal(last(s).outcome, 'settled');
    assert.equal(last(s).reward, 1100);
    s = start('false-claim');
    assert.deepEqual(replies(nodes(s).accounts), ['probe', '>judge']);
    assert.deepEqual(replies(nodes(s).judge), ['side-a', 'side-b', 'negotiate']);
    assert.ok(s.chooseDistress('negotiate').ok);
    assert.equal(last(s).ending, undefined);
    assert.equal(last(s).reward, 900);
});

test('Blue Hour and Rook · driving one crew off still leaves someone behind the hatch', () => {
    let s = start('someone-inside');
    const rook = s.ships.find(h => h.distressActor === 'rook-field');
    s.damageShip(rook, 5, 'player', rook.position, {}, undefined, true);
    assert.equal(active(s).progress.side, 'side-a');
    s.destroyShip(rook, 'player');
    sturdy(s);
    tick(s, .7);
    assert.ok(active(s).scene.until, 'the call goes on');
    assert.ok(s.heard.some(line => /^Blue Hour: Someone’s still knocking/.test(line)));
    s = reload(s);
    for (let i = 0; i < 60 && !active(s).scene.freed; i++) {
        sturdy(s);
        for (const h of s.ships) if (h.distressNeutral) h.hull = h.maxHull;
        move(s, active(s).position, 100);
        tick(s, .5);
    }
    fetchPod(s, 'inside');
    clearRaiders(s);
    assert.equal(last(s).ending, 'truce-freed');
    assert.equal(last(s).reward, 500);
});

test('Blue Hour and Rook · both crews hold the raiders off while the hatch is cut', () => {
    let s = start('someone-inside');
    probe(s);
    assert.deepEqual(options(s), ['truce', '>cables', 'decline']);
    assert.deepEqual(replies(nodes(s).cables), ['truce', 'bury']);
    assert.match(nodes(s).cables.text, /a thousand/);
    assert.ok(s.chooseDistress('truce').ok);
    move(s, active(s).position, 100);
    tick(s, 5);
    s = reload(s);
    move(s, active(s).position, 100);
    let allied = false, aimed = false;
    for (let i = 0; i < 60 && !active(s).scene.freed; i++) {
        sturdy(s);
        for (const h of s.ships) if (h.distressNeutral) h.hull = h.maxHull;
        tick(s, .5);
        move(s, active(s).position, 100);
        allied ||= s.ships.some(h => h.distressAlly && h.targetId);
        aimed ||= s.ships.some(h => h.distressRole === 'pirate' && s.ships.some(o => o.distressNeutral && o.id === h.distressTargetId));
    }
    assert.ok(active(s).scene.freed);
    assert.equal(active(s).force.pirates, 1);
    assert.ok(allied, 'a claimant takes on a raider');
    assert.ok(aimed, 'a raider goes for a claimant');
    fetchPod(s, 'inside');
    clearRaiders(s);
    assert.equal(last(s).ending, 'truce-freed');
    assert.equal(last(s).reward, 1000);
    assert.equal(s.reports[0].rescued[0].vessel, 'Meridian Spindle');
});

test('Blue Hour and Rook · the air runs out, or nobody hears about it', () => {
    let s = start('someone-inside');
    probe(s);
    s.chooseDistress('truce');
    for (let i = 0; i < 160 && active(s); i++) {sturdy(s); tick(s, 1);}
    assert.equal(last(s).ending, 'truce-late');
    for (const looked of [true, false]) {
        s = start('someone-inside');
        if (looked) probe(s);
        else assert.deepEqual(replies(nodes(s).accounts), ['probe', 'negotiate']);
        s.chooseDistress(looked ? 'bury' : 'negotiate');
        assert.equal(last(s).ending, 'left-inside');
        assert.equal(last(s).reward, 1000);
        assert.equal(s.reports[0].rescued.length, 0);
    }
    s = start('someone-inside');
    probe(s);
    s.chooseDistress('decline');
    assert.equal(last(s).ending, 'left-inside');
});

// ----------------------------------------------------------------- Ember
function seals(ask = true) {
    const s = start('relief-seals');
    assert.deepEqual(options(s), ['recover', 'decline']);
    if (ask) s.chooseDistress('recover');
    for (const crate of Object.values(s.save.world.combatWrecks).filter(w => w.distressEventId)) {
        move(s, crate.position);
        tick(s, .1);
    }
    assert.equal(active(s).phase, 'involved');
    assert.equal(active(s).scene.cases, 2);
    assert.ok(s.heard.some(line => /reported stolen/i.test(line)) && s.heard.some(line => /Eleven names/.test(line)));
    for (let i = 0; i < 240 && !active(s).progress.returnClear; i++) {
        for (const h of raiders(s)) s.destroyShip(h, 'player');
        sturdy(s);
        tick(s, .5);
    }
    move(s, s.ships.find(h => h.distressNeutral).position, 120);
    tick(s, 1);
    return s;
}
test('Ember · medicine already in the hold cannot replace either sealed case, including on reload', () => {
    let s=start('relief-seals');
    s.save.player.cargo.medicine=2;
    s.chooseDistress('recover');
    for(let i=0;i<240 && !active(s).progress.returnClear;i++){
        for(const h of raiders(s)) s.destroyShip(h,'player');
        sturdy(s);
        tick(s,.5);
    }
    assert.ok(active(s).progress.returnClear);
    for(const n of [0,1]){
        move(s,s.ships.find(h=>h.distressNeutral).position,120);
        s=reload(s);
        assert.equal(crates(s).length,2-n);
        assert.equal(active(s).scene.cases??0,n);
        assert.deepEqual(options(s),['close','withdraw']);
        if(n) assert.match(card(s).text,/other case/);
        assert.ok(!active(s).progress.returnHailed);
        for(const choice of ['handover','relief']) assert.equal(s.chooseDistress(choice).ok,false);
        assert.equal(s.save.player.cargo.medicine,2+n);
        move(s,crates(s)[0].position);
        tick(s,.1);
    }
    s=reload(s);
    move(s,s.ships.find(h=>h.distressNeutral).position,120);
    tick(s,1);
    assert.deepEqual(options(s),['>why','handover','relief']);
    assert.ok(s.chooseDistress('relief').ok);
    assert.equal(s.save.player.cargo.medicine,2);
});
test('Ember · the cases go to the port on the seals and settle once', () => {
    const s = seals();
    assert.deepEqual(options(s), ['>why', 'handover', 'relief']);
    assert.deepEqual(replies(nodes(s).why), ['handover', 'relief']);
    assert.match(card(s).mission.rows[0].value, /stolen nine days ago.*eleven names/);
    const {port} = active(s).scene, {player, world} = s.save;
    assert.ok(marketLocationIdsForSystem(player.systemId).includes(port));
    assert.ok(s.chooseDistress('relief').ok);
    assert.equal(last(s).ending, 'relief-aboard');
    assert.equal(player.cargo.medicine, undefined);
    assert.equal(player.navTargetId, port);
    const save = hydrateSave(JSON.parse(JSON.stringify(s.save)));
    assert.equal(save.player.sealedCargo.filter(c => c.missionId === `distress-relief-${port}`).length, 1);
    const other = Object.keys(LOCATIONS).find(id => id !== port && marketLocationIdsForSystem(LOCATIONS[id].systemId).includes(id));
    const credits = player.credits, stock = world.market[port].medicine.supply, {faction} = LOCATIONS[port], standing = player.reputation[faction];
    player.dockedAt = other;
    s.settleDistressSurvivors();
    assert.equal(player.credits, credits);
    player.dockedAt = port;
    s.settleDistressSurvivors();
    s.settleDistressSurvivors();
    assert.equal(player.credits, credits + 500);
    assert.equal(player.reputation[faction], standing + 3);
    const shelf = world.market[port].medicine;
    assert.equal(shelf.supply, stock + 2);
    assert.equal(shelf.lastPrice,marketPrice(port,'medicine',shelf,world.seed,world.economyClock,world));
    assert.equal(last(s).ending, 'relief-delivered');
    assert.deepEqual(s.reports.map(r => r.ending), ['relief-aboard', 'relief-delivered']);
    assert.equal(s.reports[1].locationId, port);
});

test('Ember · handing the cases over or flying off with them is remembered', () => {
    for (const [choice, ending] of [['handover', 'seals-returned'], ['fly', 'seals-kept'], ['withdraw', 'seals-kept']]) {
        // Simply picking up the cases counts as taking the job.
        const s = seals(choice !== 'fly');
        const before = s.save.player.credits;
        if (choice === 'fly') move(s, active(s).position, 5200);
        else s.chooseDistress(choice);
        tick(s, 1);
        assert.equal(s.save.player.cargo.medicine, choice === 'handover' ? undefined : 2);
        assert.equal(s.save.player.credits-before, choice==='handover'?1400:0);
        assert.equal(last(s).ending, ending);
    }
});

// -------------------------------------------------- selection, saves, text
test('a new situation plays on first contact, then rests for two hours', () => {
    const s = open(), data = s.save.world.distress;
    let pinned = 0;
    for (let seed = 1; seed <= 40; seed++) {
        data.situationsAt = seed > 20 ? {'dump-ore': s.save.world.time - 100} : seed > 10 ? {'dump-ore': s.save.world.time - 7300} : {};
        s.pickDistressVariant = () => 'convoy';
        data.active = null;
        data.lastSetups = {convoy: 1};
        data.nextAt = 0;
        data.counter = seed;
        s.distressSectorBusy = () => false;
        assert.ok(s.beginDistressPickup());
        const call = s.save.world.distress.active;
        assert.equal(call.setup, 0);
        if (seed <= 10) assert.equal(call.scene.id, 'dump-ore');
        else if (seed <= 20) pinned += Number(!!call.scene);
        else assert.equal(call.scene, undefined);
        Object.assign(data, s.save.world.distress, {active: null});
        s.save.world.distress = data;
    }
    assert.ok(pinned > 1 && pinned < 9, String(pinned));
});

test('older calls stay ordinary and damaged scenes are dropped', () => {
    const s = start('behind-bulkhead');
    const world = JSON.parse(JSON.stringify(s.save.world));
    delete world.distress.active.scene;
    assert.equal(normalizeDistress(world).active.scene, undefined);
    assert.deepEqual(distressDialogue(world.distress.active.id, {...s.save, world}).nodes.main.choices.map(c => c.distressChoice), ['accept', 'decline']);
    assert.equal(normalizeScene({id: 'dump-ore'}, 'wreck', 0), undefined);
    assert.equal(normalizeScene({id: 'constructor'}, 'wreck', 0), undefined);
    assert.deepEqual(normalizeScene({id: 'dump-ore', dumped: true, bad: {a: 1}, until: NaN}, 'convoy', 0), {id: 'dump-ore', dumped: true});
    const [entry] = normalizeDistress({distress: {migrated: true, history: [{variant: 'wreck', outcome: 'rescued', ending: 'toString', situation: 'x',
        rescued: [{key: 'a', name: 'B', role: 'king', vessel: 'C'}, {key: 'a', name: 'B', role: 'crew', vessel: 'C'}]}]}}).history;
    assert.equal(entry.ending, undefined);
    assert.equal(entry.situation, undefined);
    assert.equal(entry.rescued.length, 1);
});

test('every card and ending reads in both languages', () => {
    try {
        for (const language of ['de', 'en']) {
            for (const id of Object.keys(SITUATIONS)) {
                const s = start(id, 718, language), node = card(s);
                assert.ok(node.mission.rows.length <= 2);
                if (id === 'relief-seals') assert.equal(active(s).caller,'Ember');
                if (id === 'prize-crew')
                    assert.doesNotMatch(JSON.stringify(nodes(s)),/pirate|Pirat|hijack|hostage|Geisel|60 ?%/i, 'the trap does not give itself away');
                if (id === 'someone-inside') assert.match(nodes(s).accounts.text, /Klopfen|knocking/);
                const leave = node.choices.find(c=>c.distressChoice==='decline');
                assert.equal(leave.label,language==='de'?'Weiterfliegen.':'Leave the scene.');
                // Walk every stage a pilot can be shown before committing.
                const stages = [{}, {seen: true}, {seen: true, close: true}];
                for (const stage of stages) {
                    Object.assign(active(s).scene, stage);
                    const all = nodes(s);
                    setLanguage(language === 'de' ? 'en' : 'de');
                    const other = nodes(s);
                    setLanguage(language);
                    for (const [key, entry] of Object.entries(all)) {
                        assert.ok(entry.choices.length <= 3, id + ' ' + key);
                        entry.choices.forEach((c, i) => {
                            assert.notEqual(c.label, other[key].choices[i].label);
                            assert.ok(!c.next || all[c.next], c.next);
                            assert.doesNotMatch(c.label, /\d.*cr\b|Ruf|standing|−\d/, 'no price or consequence on a reply');
                        });
                        for (const text of [entry.text, ...entry.choices.map(c => c.label), ...entry.mission?.rows.flatMap(r => [r.label, r.value]) ?? []])
                            assert.ok(typeof text === 'string' && text && !/undefined|NaN|\{/.test(text), text);
                        if (key !== 'main') assert.ok(entry.silent, key);
                    }
                }
            }
            for (const ending of SITUATION_ENDINGS) {
                assert.notEqual(...situationEnding(ending));
                assert.equal(distressOutcomeText({variant: 'wreck', outcome: 'rescued', ending, reward: 0})[0], situationEnding(ending)[0]);
            }
        }
    } finally {
        setLanguage('en');
    }
});

test('an ordinary repair reports the captain it helped', () => {
    const s = open();
    s.debugStartDistress('power', 0, {distance: 100});
    const {caller} = active(s), voiced = s.ships.find(h => h.distressNeutral);
    s.finishDistress(active(s), 'supplied', {reward: 800});
    assert.equal(s.reports[0].caller, caller);
    assert.equal(s.reports[0].ending, undefined);
    assert.equal(s.reports[0].rescued[0].name, 'Henrik Dahl');
    assert.equal(s.reports[0].rescued[0].voiceId, voiced.voiceId);
    assert.ok(distressJournal(s.save).length);
});

for(const tier of [2,3]) test('Bright Mercy · tier '+tier+' reaches the port wire and preserves the captain through a save',()=>{
    const s=open();
    delete s.onDistressOutcome; // Route the settlement through the real career.
    const region=s.careerRegionAt.bind(s);
    s.careerRegionAt=position=>({...region(position),danger:tier===2?.55:.85,lootTier:tier});
    assert.ok(s.debugStartDistress('trap',0,{situation:'prize-crew',seed:718,distance:900}));
    assert.equal(active(s).force.tier,tier);
    active(s).progress.briefedAt=s.save.world.time+1e-6;
    assert.ok(s.chooseDistress('scan').ok);
    const prize=mercy(s);
    s.damageShip(prize,prize.shield+prize.maxHull*.45,'player',prize.position);
    tick(s,.1);
    clearRaiders(s);
    assert.equal(last(s).ending,'prize-freed');
    assert.ok(LOCATIONS[last(s).port]);
    assert.equal(s.save.world.captains[0].name,'Leonie Marsh');
    assert.equal(nearbyCaptain(s.save),undefined);
    changeVoyage(s);
    const next=hydrateSave(JSON.parse(JSON.stringify(s.save)));
    const captain=nearbyCaptain(next);
    assert.equal(captain.hullId,prize.hullId);
    assert.equal(captain.vessel,'Bright Mercy');
    const wire=portWire(next,last(s).port);
    assert.ok(wire.news.some(n=>n.title.includes('Bright Mercy')));
    assert.ok(wire.notes.some(n=>n.title.includes(captain.name)));
});
