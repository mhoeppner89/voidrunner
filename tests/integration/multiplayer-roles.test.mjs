import assert from 'node:assert/strict';
import test from 'node:test';
import { weaponForOutfit } from '../../src/game/weapons.js';
import { SHIPS } from '../../src/game/data.js';
import { LOADOUT_KEYS, validateLoadout } from '../../src/game/outfitting.js';
import { MatchHost } from '../../src/game/multiplayer/matchHost.js';
import { createMultiplayerMatch } from '../../src/game/multiplayer/matchRules.js';
import { MATCH_ROLES, roleFit } from '../../src/game/multiplayer/matchRoles.js';
import { MatchWorld, MATCH_STEP } from '../../src/game/multiplayer/matchWorld.js';

const noop = () => {};

test('each role has a legal fixed Tier II kit with a single gun type and fresh magazines', () => {
    const roles = Object.keys(MATCH_ROLES);
    assert.equal(roles.length, 3);
    const hulls = new Set(), weapons = new Set();
    for (const role of roles) {
        const match = createMultiplayerMatch({ hostId: 'host', settings: { mode: 'quick-dm' } });
        match.addPlayer('guest');
        assert.ok(match.selectRole('host', role).ok);
        assert.ok(match.selectRole('guest', role).ok);
        const [actor, other] = match.start('host').actors;
        const { shipId, outfitting } = actor;
        const fit = outfitting.loadouts[shipId];
        assert.equal(SHIPS[shipId].tier, 2);
        assert.ok(validateLoadout(actor, shipId, fit).ok);
        for (const slot of LOADOUT_KEYS) for (const id of fit[slot].filter(Boolean)) assert.match(id, /^pvp-.*-t2$/);
        assert.equal(new Set(fit.guns.filter(Boolean)).size, 1);
        assert.equal(fit.fireGroups.activeGroup, 'ALL');
        assert.ok(fit.utility.includes('pvp-fire-control-t2'));
        assert.deepEqual(fit.launchers, ['pvp-seeker-launcher-t2']);
        assert.equal(Object.values(actor.launcherMagazines)[0].rounds, 4);
        assert.deepEqual(other.outfitting, outfitting);
        assert.notEqual(other.outfitting.loadouts[shipId], fit);
        hulls.add(shipId);
        weapons.add(actor.weaponId);
        assert.equal(match.recordDeath('guest','host').points, 100);
        match.tick(300);
        assert.deepEqual(match.result.winnerIds, ['host']);
        assert.deepEqual(match.result.winnerTeams, []);
    }
    const light = weaponForOutfit(MATCH_ROLES.interceptor.gun);
    const classic = weaponForOutfit('pvp-pulse-cannon-t2');
    assert.ok(Math.abs(light.damageFlat - classic.damageFlat * .8) < 1e-8);
    assert.equal(light.range, classic.range);
    assert.equal(hulls.size, 3);
    assert.equal(weapons.size, 3);
});

test('a format change clears readiness, protects the kits and preserves the Classic loadout', () => {
    const match = createMultiplayerMatch({ hostId: 'host' });
    match.selectStarter('host', 'speedster');
    match.selectStarterGear('host', 'utility', 'capacitor-bank');
    match.selectPaint('host', 3);
    match.confirmStarter('host');
    match.addBot('host', 'brick');
    const before = match.snapshot().players[0];
    assert.equal(match.selectRole('host', 'brawler').ok, false);
    assert.ok(match.configure('host', { mode: 'quick-dm' }).ok);
    assert.equal(match.canStart(), false);
    assert.equal(match.selectRole('host', 'constructor').ok, false);
    assert.equal(match.selectRole('host', ['marksman']).ok, false);
    assert.equal(match.selectStarterGear('host', 'guns', 'ripper').ok, false);
    assert.equal(match.selectStarter('host', 'wayfarer').ok, false);
    assert.ok(match.selectRole('host', 'marksman').ok);
    assert.equal(match.canStart(), true);
    assert.ok(match.configure('host', { mode: 'quick-tdm', friendlyFire: true }).ok);
    assert.equal(match.settings.friendlyFire, false);
    assert.equal(match.snapshot().players[0].starterReady, false);
    assert.ok(match.configure('host', { mode: 'ffa' }).ok);
    assert.deepEqual(match.snapshot().players[0], { ...before, starterReady: false });
});

test('2v2 supports late joiners and bots with fixed roles and no friendly damage', () => {
    const match = createMultiplayerMatch({ hostId: 'host', settings: { mode: 'quick-tdm' } });
    match.selectRole('host', 'interceptor');
    match.addPlayer('guest');
    match.selectRole('guest', 'marksman');
    assert.equal(match.canStart(), false);
    match.fillBotSeats('host');
    assert.ok(match.start('host').ok);
    assert.equal(match.selectRole('guest', 'brawler').ok, false);
    assert.deepEqual(match.snapshot().players.map(p => p.roleId), ['interceptor', 'marksman', 'brawler', 'marksman']);
    assert.equal(match.canDamage('host', 'bot:brick'), false);
    assert.equal(match.canDamage('host', 'guest'), true);
    assert.equal(match.recordDeath('guest', 'host').points, 100);
    assert.equal(match.recordDeath('bot:brick', 'host').points, 0);
    match.tick(300);
    assert.deepEqual(match.result.winnerTeams, ['red']);
    assert.deepEqual(match.result.winnerIds, []);
    match.returnToLobby('host');
    assert.equal(match.snapshot().players[1].roleId, 'marksman');
    assert.equal(match.canStart(), false);
});

test('guest and bot relaunch after three seconds, including a reconnect during the wait', () => {
    const messages = [];
    const host = new MatchHost(message => messages.push(message));
    host.receive({ type:'open', name:'Host', seed:27 });
    host.receive({ type:'join', id:'guest', name:'Guest' });
    host.command('host', 'configure', { patch:{ mode:'quick-dm' } });
    host.command('host', 'role', { roleId:'interceptor' });
    host.command('guest', 'role', { roleId:'brawler' });
    host.command('host', 'add-bot', { characterId:'latch' });
    host.command('host', 'start', {});
    const { match } = host;
    assert.equal(match.phase, 'playing');
    const session = { save:{ player:{ position:[0,0,0] }, world:{} }, renderer:{ updateWorld:noop }, siteSpotClear:()=>true };
    const world = host.world = new MatchWorld(match, session, events => host.events(events), noop, id => host.fit(id));
    host.live = true;
    for (const actor of world.actors()) assert.ok(world.spawn(actor));
    const guest = match.players.get('guest');
    Object.values(guest.actor.launcherMagazines)[0].rounds = 0;
    guest.actor.outfitting.loadouts[guest.shipId].fireGroups.activeGroup = 'B';
    for (const id of ['guest','bot:latch']) world.recordDeath(id, 'host', 1);
    world.flushEvents();
    assert.equal(match.shopFor('guest'), null);
    assert.equal(match.buyEquipment('guest', 'ripper', 'guns', 0).code, 'shop-closed');
    assert.equal(match.buyHull('guest', 'talon').code, 'shop-closed');
    host.command('guest','respawn',{});
    world.handoff('guest', true);
    world.handoff('guest', false);
    for (let i = 0; i < 179; i++) world.advance(MATCH_STEP);
    assert.equal(guest.actor, null);
    world.advance(MATCH_STEP);
    for (const pilot of [guest, match.players.get('bot:latch')]) {
        assert.equal(pilot.credits, 0);
        assert.equal(pilot.life, 2);
        assert.equal(Object.values(pilot.actor.launcherMagazines)[0].rounds, 4);
        assert.deepEqual(pilot.actor.outfitting.loadouts, roleFit(pilot.roleId).loadouts);
    }
    assert.ok(messages.some(m => m.type === 'fit' && m.id === 'guest' && m.fit.life === 2));
    assert.equal(match.players.get('host').score, 200);
});
