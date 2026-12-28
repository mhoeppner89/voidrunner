import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DE_CATALOG } from '../../src/game/i18n-de.js';
import { setLanguage } from '../../src/game/i18n.js';
import { chooseRunReward, hireRunWingman, newArenaRun, runWingmanOffers, changeRunHull } from '../../src/game/arenaRun.js';
import { squadEntry, squadView } from '../../src/game/multiplayer/squadView.js';

setLanguage('en');
const esc = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const kit = {
    html: esc, literal: esc,
    button: (action, label, { primary, disabled } = {}) => `<button data-match-action="${action}"${primary ? ' class="primary"' : ''}${disabled ? ' disabled' : ''}>${label}</button>`,
    back: label => `<button data-ui-command="multiplayer-back">${label}</button>`,
    hullArt: id => `<img data-hull="${id}">`, invitation: () => '<div class="invitation"></div>', readyMeter: () => '<span class="match-meter"></span>',
};
const seats = [['host', 'Nyx', true], ['p1', 'Ada <b>', false], ['p2', 'Tamsin', false]];
const crew = (count, over = {}) => seats.slice(0, count).map(([id, name, starterReady]) => ({
    id, name, starterReady, paint: 0, connected: true, away: false, starterShipId: 'talon', shipId: 'talon', score: 10, kills: 1,
    dealt: 100, knockouts: 0, revives: 0, levels: 1, shield: 10, maxShield: 20, hull: 10, maxHull: 20, ...over[id],
}));
const room = (players, over = {}) => ({ phase: 'lobby', settings: { mode: 'squad', hard: false }, wave: 0, players, canStart: false, seconds: null, ...over });
const model = (state, over = {}) => ({ screen: 'lobby', host: true, localId: 'host', requests: [], roomCode: '4821', ui: {}, state,
    pilot: state?.players.find(pilot => pilot.id === (over.localId ?? 'host')), ...over });
const markup = view => [view.title, view.lead, view.meter, view.body, view.footer].join('\n');
const key = (view, action) => markup(view).match(new RegExp(`<button[^>]*data-match-action="${action}"[^>]*>`))?.[0];

function atOpening() {
    const save = newArenaRun(false, 718);
    changeRunHull(save, save.arenaRun.hullOffers[0]);
    return save;
}
function fitted() {
    const save = atOpening();
    while (!save.arenaRun.rewardChosen) assert.ok(chooseRunReward(save, save.arenaRun.offers[0]));
    return save;
}
function hiring() {
    const save = fitted(), run = save.arenaRun;
    Object.assign(run, { wave: 8, cleared: 8, rewardChosen: false, hullChosen: false });
    run.wingmanOffers = runWingmanOffers(save);
    return save;
}

test('the way in offers host, join, Hard Run and a saved run only when they exist', () => {
    assert.match(squadEntry(kit), /data-match-action="squad"/);
    const plain = squadView({ screen: 'squad' }, kit);
    assert.ok(key(plain, 'squad-host') && key(plain, 'show-join'));
    assert.equal(key(plain, 'squad-hard') ?? key(plain, 'squad-resume'), undefined);
    const saved = squadView({ screen: 'squad', squadHard: true, squadResume: { wave: 11, hard: true, size: 3 } }, kit);
    assert.ok(key(saved, 'squad-hard') && key(saved, 'squad-resume'));
    assert.match(saved.body, /Wave 12 of 25/);
    const group = squadView({ screen:'squad', squadResume:{seed:15,wave:11,size:4}, earlierSquads:[{seed:12,wave:3,size:2,crew:'Rae'}] },kit);
    assert.match(group.body,/data-match-id="15"/);
    assert.match(group.body,/data-match-id="12"/);
    assert.match(group.body,/Rae/);
});

test('run picks travel as squad-run and never reach the solo command handler', () => {
    for (const [save, ui, actions] of [
        [newArenaRun(false, 718), {}, ['hull']], [atOpening(), {}, ['reward', 'accept']],
        [hiring(), {}, ['wingman']], [fitted(), { runFitOpen: true }, ['mount', 'fitting']],
    ]) {
        const view = squadView(model(room(crew(2, { host: { starterReady: false } })), { shop: save, ui }), kit), text = markup(view);
        assert.deepEqual([...text.matchAll(/data-ui-command="([^"]+)"/g)].map(match => match[1]), ['multiplayer-back']);
        for (const action of actions) assert.match(text, new RegExp(`data-match-action="squad-run" data-run-action="${action}"`));
        assert.doesNotMatch(text, /data-run-action="undefined"/);
    }
});

test('a pilot who joins late sees how many picks are left', () => {
    const save = fitted();
    Object.assign(save.arenaRun, { wave: 6, rewardChosen: false, extraPicks: 2 });
    assert.match(squadView(model(room(crew(2, { host: { starterReady: false } })), { shop: save }), kit).lead, /EQUIPMENT CHOICE · 2 more/);
});

test('only the squad lead picks and commands the wingmen', () => {
    const offers = view => [...view.body.matchAll(/<button[^>]*data-run-action="wingman"[^>]*>/g)].map(match => /\sdisabled/.test(match[0]));
    assert.deepEqual(offers(squadView(model(room(crew(1)), { shop: hiring() }), kit)), [false, false, false]);
    const guest = squadView(model(room(crew(2)), { shop: hiring(), host: false, localId: 'p1' }), kit);
    assert.deepEqual(offers(guest), [true, true, true]);
    assert.match(guest.footer, /Nyx picks the wingman/);
    const save = hiring();
    assert.ok(hireRunWingman(save, save.arenaRun.wingmanOffers[0].id));
    save.arenaRun.rewardChosen = true;
    const orders = view => [...view.body.matchAll(/<button[^>]*data-run-action="order"[^>]*>/g)].map(match => /\sdisabled/.test(match[0]));
    assert.deepEqual(new Set(orders(squadView(model(room(crew(1)), { shop: save }), kit))), new Set([false]));
    assert.deepEqual(new Set(orders(squadView(model(room(crew(2)), { shop: save, host: false, localId: 'p1' }), kit))), new Set([true]));
});

test('pilots ready up after their picks and the host launches a complete squad', () => {
    const save = fitted();
    assert.equal(key(squadView(model(room(crew(2)), { shop: atOpening() }), kit), 'squad-ready'), undefined, 'picks come first');
    const waiting = squadView(model(room(crew(2)), { shop: save, ui: { runFitOpen: true } }), kit);
    assert.match(key(waiting, 'squad-ready'), /aria-pressed="true"/);
    assert.match(key(waiting, 'squad-start'), /\sdisabled/);
    assert.match(waiting.footer, /Waiting for Ada &lt;b>/);
    assert.doesNotMatch(markup(waiting), /data-run-action="(fitting|mount)"/, 'a ready pilot stands down before changing the fit');
    const alone = squadView(model(room(crew(1)), { shop: save }), kit);
    assert.match(key(alone, 'squad-start'), /\sdisabled/);
    assert.match(alone.footer, /A second pilot has to join/);
    const go = room(crew(2, { p1: { starterReady: true } }), { canStart: true });
    assert.doesNotMatch(key(squadView(model(go, { shop: save }), kit), 'squad-start'), /\sdisabled/);
    assert.equal(key(squadView(model(go, { shop: save, host: false, localId: 'p1' }), kit), 'squad-start'), undefined);
});

test('an autopilot seat neither blocks the launch nor closes the room', () => {
    const state = room(crew(3, { p1: { away: true }, p2: { starterReady: true } }), { canStart: true });
    const view = squadView(model(state, { shop: fitted() }), kit);
    assert.doesNotMatch(view.footer, /Waiting for/);
    assert.match(view.body, /Autopilot/);
    assert.match(view.body, /2 open/);
    assert.equal(view.paintClosed, true, 'paint waits until the pilot stands down');
});

test('the flight line keeps the door open on every picking stage', () => {
    for (const shop of [undefined, newArenaRun(false, 718), atOpening(), fitted(), hiring()]) {
        const view = squadView(model(room(crew(2)), { shop, requests: [{ id: 'r1', name: 'Oakes' }] }), kit);
        assert.ok(view.live);
        assert.match(key(view, 'approve'), /data-match-id="r1"/);
        assert.match(view.body, /data-match-room-code>4821/);
        assert.match(view.body, /class="invitation"/);
        assert.match(view.meter, /data-squad-clock/);
        assert.doesNotMatch(view.body, /Ada <b>/);
    }
    const guest = squadView(model(room(crew(2)), { shop: fitted(), host: false, localId: 'p1', requests: [{ id: 'r1', name: 'Oakes' }] }), kit);
    assert.doesNotMatch(guest.body, /squad-invite|squad-door/);
});

test('scores rank the squad and leaving asks first', () => {
    const players = crew(3, { p2: { score: 900 }, p1: { away: true } });
    const flying = squadView(model(room(players, { phase: 'playing' }), { screen: 'score' }), kit);
    assert.ok(key(flying, 'leave'));
    assert.ok(flying.body.indexOf('Tamsin') < flying.body.indexOf('Nyx'));
    assert.match(flying.body, /Autopilot/);
    const hard = squadView(model(room(players, { phase: 'ended', won: true, cleared: 25, settings: { mode: 'squad', hard: true } }), { screen: 'ended' }), kit);
    assert.match(hard.body, /Run complete/);
    assert.doesNotMatch(hard.body, /Revives/);
    const leaving = squadView(model(room(players, { phase: 'playing', wave: 4 }), { screen: 'score', confirmLeave: true }), kit);
    assert.ok(key(leaving, 'squad-forfeit') && key(leaving, 'squad-stay'));
    assert.match(leaving.body, /resume from wave 5/);
});

test('every Squadron Run string has a German entry', () => {
    const source = readFileSync(new URL('../../src/game/multiplayer/squadView.js', import.meta.url), 'utf8');
    const used = new Set();
    for (const match of source.matchAll(/\b(?:t|literal)\(/g)) {
        let depth = 1, end = match.index + match[0].length;
        while (depth && end < source.length) depth += { '(': 1, ')': -1 }[source[end++]] ?? 0;
        for (const [, text] of source.slice(match.index, end).matchAll(/'([^'\n]+)'/g)) if (/^[A-Z0-9{]/.test(text)) used.add(text);
    }
    for (const label of ['Damage', 'Kills', 'Knockouts', 'Revives', 'Waves flown', 'Left', 'Autopilot', 'Ready', 'Fitting out', 'You', 'Host']) used.add(label);
    assert.ok(used.size > 45, String(used.size));
    assert.deepEqual([...used].filter(text => !Object.hasOwn(DE_CATALOG, text)), []);
});
