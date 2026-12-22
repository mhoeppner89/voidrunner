import assert from 'node:assert/strict';
import test from 'node:test';
import { Worker } from 'node:worker_threads';
import { HostLink } from '../../src/game/multiplayer/hostLink.js';
import { matchFieldData } from '../../src/game/multiplayer/matchFieldData.js';
import { MatchField } from '../../src/game/multiplayer/matchField.js';
import { fieldWorld } from '../helpers/field-world.mjs';
import { ARENA_SITE_IDS, arenaSite } from '../../src/game/arenaSites.js';

test('worker and construction fallback deliver identical seeded snapshots, events, fits and standings', {timeout:30000}, async () => {
    const commands = [
        {type:'open', name:'Pilot', seed:718, solo:true},
        {type:'join', id:'guest', name:'Lan'},
        {type:'command', id:'host', action:'bot-difficulty', args:{id:'bot:brick', difficulty:'ace'}},
        {type:'command', id:'host', action:'confirm-loadout'},
        {type:'command', id:'guest', action:'confirm-loadout'},
        {type:'command', id:'host', action:'start'},
        {type:'ready', id:'guest', round:1},
        {type:'prepare', round:1, field:matchFieldData({save:{player:{position:[0,0,0],systemId:'helios-verge'}}})},
    ];
    for (let tick=0; tick<600; tick++) {
        if (tick%2 === 0) commands.push({type:'input', round:1, id:'host',
            input:{sequence:tick, life:1, fire:true, yaw:.6, throttleSet:.75, weaponCycle:tick===200}});
        commands.push({type:'test-advance', seconds:1/60});
    }
    commands.push({type:'test-advance', seconds:300}, {type:'command', id:'host', action:'rematch'});
    async function run(attach) {
        const messages = [];
        const {promise,resolve,reject} = Promise.withResolvers();
        const port = attach(data => {
            if (data.type === 'listening') return;
            messages.push(data);
            if (data.type === 'state' && data.state.phase === 'lobby' && messages.some(m=>m.state?.phase === 'ended')) resolve();
        },reject);
        try {
            for (const command of commands) port.send(command);
            await promise;
            return messages;
        } finally { await port.close(); }
    }
    const [remote, local] = await Promise.all([
        run((onMessage,onFailure) => {
            const worker = new Worker(new URL('../helpers/match-worker.mjs',import.meta.url));
            worker.on('message', onMessage);
            worker.on('error', onFailure);
            return {send:data=>worker.postMessage(data), close:()=>worker.terminate()};
        }),
        // Node has no global browser Worker, exercising the real MessageChannel fallback.
        run((onMessage,onFailure) => new HostLink(onMessage,onFailure,true)),
    ]);
    assert.deepEqual(remote,local);
    assert.ok(remote.filter(m=>m.type === 'world').length > 160);
    assert.ok(remote.some(m=>m.type === 'events'));
    const last = remote.findLast(m=>m.type === 'world').snapshot;
    assert.ok(last.actors.some(actor=>actor.id === 'host' && actor.throttle > 0));
    assert.deepEqual(remote.filter(m=>m.type === 'fit').map(m=>m.id),['host','guest']);
});

test('headless field receives each staged site with the same ordered colliders and launch entries', () => {
    const session = fieldWorld(718,{arena:true});
    for (const id of ARENA_SITE_IDS) {
        session.stageArenaSite(id);
        const site = arenaSite(id);
        const field = new MatchField(structuredClone(matchFieldData(session)));
        assert.deepEqual(field.arenaStage.entries,session.arenaStage.entries,id);
        assert.deepEqual(field.save.player.position, session.save.player.position,id);
        if (!site.instanceId) continue;
        const bodies = scene => scene.activeFieldObstacles(site.instanceId).map(o=>[o.id,o.x,o.y,o.z,o.radius,o.meshIndices?.length,o.meshVerts?.length,o.box]);
        assert.deepEqual(bodies(field),bodies(session),id);
    }
});
