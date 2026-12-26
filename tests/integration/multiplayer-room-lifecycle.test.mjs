import assert from 'node:assert/strict';
import { startWithConfirmedLoadouts } from '../helpers/multiplayer.mjs';
import test from 'node:test';
import { createMultiplayerMatch } from '../../src/game/multiplayer/matchRules.js';
import { MatchFlight } from '../../src/game/multiplayer/matchFlight.js';
import { MatchHost } from '../../src/game/multiplayer/matchHost.js';
import { Multiplayer, PROTOCOL } from '../../src/game/multiplayer/multiplayer.js';

function host(ids) {
    const match = createMultiplayerMatch({ hostId: 'host' });
    for (const id of ids) assert.ok(match.addPlayer(id, id).ok);
    const room = Object.assign(Object.create(Multiplayer.prototype), {
        Flight: MatchFlight, host: true, localId: 'host', match, screen: 'lobby', state: match.snapshot(),
        link: { peerIds: [...ids], send() {}, broadcast() {} },
        render() {}, view: { panel: { classList: { contains: () => true } } },
    });
    const sim = new MatchHost(data => room.hostMessage(data));
    sim.match = match;
    room.sim = sim;
    room.authority = {send:data => sim.receive(data)};
    return room;
}

test('disconnecting during a four-pilot roster update keeps the seat open on every remaining screen', () => {
    const room = host(['a', 'b', 'c']);
    const lastState = new Map();
    room.link.send = (id, message) => {
        if (id === 'b') {
            room.link.peerIds = ['a', 'c'];
            room.disconnected('b', 'Peer left the session.');
        } else lastState.set(id, message.state);
    };
    room.sim.publishState();
    for (const state of [room.state, ...lastState.values()])
        assert.deepEqual(state.players.map(p => p.id), ['host', 'a', 'c']);
    room.link.peerIds.push('d');
    room.receive('d', { v: PROTOCOL, type: 'hello', name: 'Replacement' });
    assert.equal(room.state.players.find(p => p.id === 'd').slot, 2);
    assert.equal(room.state.players.length, 4);
});

test('a round ending while the host loads disposes the late session and keeps the result', async () => {
    const room = host(['a']);
    startWithConfirmedLoadouts(room.match);
    room.state = room.match.snapshot();
    let finishLoad;
    room.startFlight = () => new Promise(resolve => { finishLoad = resolve; });
    const stopped = [];
    room.stopFlight = session => stopped.push(session);
    const loading = room.prepareRound(room.state);
    try {
        room.disconnected('a', 'Peer left the session.');
        assert.equal(room.screen, 'ended');
        const session = { save: { player: { position: [0, 0, 0] } }, siteSpotClear: () => true };
        finishLoad(session);
        await loading;
        assert.deepEqual(stopped, [session]);
        assert.equal(room.screen, 'ended');
        assert.equal(room.sim.world, undefined);
        assert.equal(room.sim.clock, undefined);
        assert.equal(room.loadTimeout, undefined);
    } finally {
        room.sim.stop();
    }
});

test('a slow peer leaving on the opening snapshot does not restart an ended round clock', () => {
    const room = host(['a']);
    startWithConfirmedLoadouts(room.match);
    room.state = room.match.snapshot();
    room.screen = 'preparing';
    room.sim.ready = new Set(['a']);
    room.flight = { setFitting() {}, updateSnapshot() {} };
    room.sim.world = { snapshot: () => ({ tick: 0 }), fittingFor: () => ({ life: 1 }) };
    room.link.broadcast = () => {
        room.link.peerIds = [];
        room.disconnected('a', 'The connection could not keep up.');
    };
    try {
        room.sim.receive({type:'ready', id:'host', round:room.match.round});
        assert.equal(room.screen, 'ended');
        assert.equal(room.live, false);
        assert.equal(room.sim.clock, undefined);
    } finally {
        room.sim.stop();
    }
});

test('a mixed room waits for human peers to load and sends fitting packets only to humans', () => {
    const room = host(['a']);
    assert.ok(room.match.addBot('host', 'brick').ok);
    assert.ok(startWithConfirmedLoadouts(room.match).ok);
    room.sim.ready = new Set();
    room.sim.world = {};
    const fits = [], published = [];
    room.sim.fit = id => fits.push(id);
    room.sim.publishWorld = force => published.push(force);
    try {
        room.sim.receive({type:'ready', id:'host', round:room.match.round});
        assert.notEqual(room.sim.live, true);
        assert.deepEqual(published, []);
        room.sim.receive({type:'ready', id:'a', round:room.match.round});
        assert.equal(room.sim.live, true);
        assert.deepEqual(fits, ['host', 'a']);
        assert.deepEqual(published, [true]);
    } finally {
        room.sim.stop();
    }
});

test('solo Start guides the host through confirmation and waits if a guest joins during the loadout', async () => {
    const room = host([]);
    assert.ok(room.match.addBot('host', 'brick').ok);
    room.sim.publishState();
    room.prepareRound = () => { room.screen = 'preparing'; room.flight = {}; };
    await room.act('start');
    assert.equal(room.screen, 'loadout');
    assert.ok(room.launchAfterLoadout);
    room.link.peerIds.push('a');
    room.receive('a', { v: PROTOCOL, type: 'hello', name: 'Guest' });
    await room.act('confirm-loadout');
    assert.equal(room.match.phase, 'lobby');
    assert.ok(room.match.players.get('host').starterReady);
    room.disconnected('a', 'Peer left the session.');
    await room.act('start');
    assert.equal(room.match.phase, 'playing');
    assert.equal(room.screen, 'preparing');
});

test('a rematch requested during a cancelled load waits for a fresh session before declaring ready', async () => {
    const room = host(['a']);
    room.host = false;
    room.localId = 'a';
    startWithConfirmedLoadouts(room.match);
    room.state = room.match.snapshot();
    const messages = [];
    room.link.send = (id, message) => messages.push(message);
    const stopped = [];
    room.stopFlight = session => { if (session) stopped.push(session); };
    let active;
    const loads = [];
    room.startFlight = config => {
        if (active) return active;
        active = new Promise(resolve => loads.push({ config, resolve }));
        return active;
    };
    const firstLoad = room.prepareRound(room.state);
    room.match.finish('players-left');
    room.applyState(room.match.snapshot());
    room.match.returnToLobby('host');
    room.applyState(room.match.snapshot());
    assert.ok(startWithConfirmedLoadouts(room.match).ok);
    room.state = room.match.snapshot();
    const nextLoad = room.prepareRound(room.state);
    const firstSession = { save: { player: { position: [0, 0, 0] } } };
    loads[0].resolve(firstSession);
    active = undefined;
    await firstLoad;
    assert.deepEqual(stopped, [firstSession]);
    assert.equal(loads.length, 2);
    assert.equal(loads[1].config.multiplayer, room.flight);
    const nextSession = { save: { player: { position: [1, 0, 0] } } };
    loads[1].resolve(nextSession);
    await nextLoad;
    assert.equal(room.flight.session, nextSession);
    assert.deepEqual(messages.map(message => [message.type, message.round]), [['ready', 2]]);
});

test('pilots can withdraw readiness in the lobby without changing their ship', () => {
    const { sim, match } = host(['a']);
    const pilot = match.players.get('a');
    const ship = pilot.starterShipId;
    for (const id of ['host', 'a']) sim.receive({ type:'command', id, action:'confirm-loadout' });
    assert.ok(match.canStart());
    sim.receive({ type:'command', id:'a', action:'unready' });
    assert.equal(match.canStart(), false);
    assert.equal(pilot.starterShipId, ship);
    assert.ok(match.players.get('host').starterReady);
    assert.ok(startWithConfirmedLoadouts(match).ok);
    assert.equal(match.confirmStarter('a', false).ok, false);
});

test('rematch checks remaining voters and minimum seats when a pilot leaves', () => {
    for (const ids of [['a','b','c'], ['a','b'], ['a']]) {
        const { sim, match } = host(ids);
        sim.emit = () => {};
        assert.ok(startWithConfirmedLoadouts(match).ok);
        match.finish('time');
        for (const id of ['host', ...ids.slice(0, 1)]) {
            if (id !== ids.at(-1)) sim.receive({ type:'command', id, action:'again' });
        }
        assert.equal(match.phase, 'ended');
        sim.receive({ type:'disconnect', id:ids.at(-1) });
        const unanimous = ids.length === 2;
        assert.equal(match.phase, unanimous ? 'playing' : 'ended');
        assert.equal(match.round, unanimous ? 2 : 1);
    }
});

test('pasted room links survive a reconnect and partial numeric codes stay local', async () => {
    const joined = [];
    const token = 'a'.repeat(32);
    const room = Object.assign(Object.create(Multiplayer.prototype), {
        render() {}, joinCode:'12 3', roomEndpoint:'./multiplayer',
        makeLink() { return this.link = { joinRoom(value) { joined.push(value); }, close() {} }; },
    });
    await assert.rejects(room.joinRoom(), /four digits|vier Ziffern/);
    assert.equal(room.link, undefined);
    room.joinCode = 'https://example.test/game.html#room=' + token;
    await room.joinRoom();
    room.joinCode = room.rejoinRoom;
    await room.joinRoom();
    assert.deepEqual(joined, [token, token]);
});

test('cold reconnect ignores duplicate snapshots and a late flight import after the round ends', async () => {
    const room = host(['a']);
    startWithConfirmedLoadouts(room.match);
    const state = room.match.snapshot();
    room.Flight = undefined;
    let finish, starts = 0, imports = 0;
    room.loadFlightClass = () => new Promise(resolve => {
        imports++;
        finish = () => { room.Flight = MatchFlight; resolve(); };
    });
    room.startFlight = () => { starts++; };
    room.applyState(state);
    room.applyState(room.match.snapshot());
    assert.equal(room.screen, 'preparing');
    assert.equal(imports, 1);
    room.match.finish('players-left');
    room.applyState(room.match.snapshot());
    finish();
    await Promise.resolve();
    assert.equal(starts, 0);
    assert.equal(room.flight, undefined);
    assert.equal(room.screen, 'ended');
});
