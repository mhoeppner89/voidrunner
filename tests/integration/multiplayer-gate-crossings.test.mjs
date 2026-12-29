import test from 'node:test';
import assert from 'node:assert/strict';
import {BlackBox, GATE_RADIUS} from '../../src/game/multiplayer/blackBox.js';
import {Drift} from '../../src/game/multiplayer/drift.js';

// A shared host path in a gate's local frame. x is distance along its axis,
// y the distance from its centreline. The recorder starts at the route origin.
function fly(mode, steps) {
    const actor = {id:'pilot', team:'red', hull:50, position:[0,0,0]};
    const pilot = {actor, deliveries:0, sortie:{cargo:[]}};
    const match = {remainingSeconds:150, players:new Map([[actor.id,pilot]]), deliveries:{red:0}, checkEvacuation(){}};
    const world = {tick:1, events:[], site:{}, match, inputs:new Map(), bots:new Map()};
    const route = {origin:[0,0,0], red:[800,0,0], blue:[-800,0,0]};
    const game = mode === 'drift' ? new Drift(world) : new BlackBox(world,route);
    if (mode === 'drift') {
        game.sector = {gates:[{id:'A',position:route.red,axis:[-1,0,0],cycle:{open:true,until:1000}}]};
        game.exits.stage([]);
    } else {
        game.release(actor);
        game.step([actor]);
    }
    for (const [x,y,open=true] of steps) {
        actor.position[0] = 800+x;
        actor.position[1] = y;
        if (game.sector) {
            game.sector.gates[0].cycle.open=open;
            if (pilot.actor) game.exits.fly(actor,pilot);
        } else game.step([actor]);
        world.tick++;
    }
    return world.events.filter(e=>e.action === (mode === 'drift' ? 'out' : 'score')).length;
}
for (const mode of ['blackbox','drift']) {
    test(mode+' measures the ring where the flight path cuts it in either direction', () => {
        for (const d of [1,-1]) {
            // Approach the back of the ring by passing outside it first.
            const approach = d===1 ? [] : [[-5,145],[5,145]];
            assert.equal(fly(mode,[...approach,[-.5*d,114.4],[1.5*d,116]]),1);
            assert.equal(fly(mode,[...approach,[-.5*d,116],[1.5*d,114.4]]),0);
            assert.equal(fly(mode,[...approach,[-d,GATE_RADIUS],[d,GATE_RADIUS]]),1);
        }
    });
    test(mode+' requires a crossing, including when a tick ends exactly on the plane', () => {
        assert.equal(fly(mode,[[-1,80],[0,80],[-1,80]]),0);
        assert.equal(fly(mode,[[-1,80],[0,80],[1,80],[-1,80]]),1);
        assert.equal(fly(mode,[[-1,114],[0,116],[1,114]]),0);
    });
}
test('a closed Drift gate cannot bank a crossing until the power comes on', () => {
    assert.equal(fly('drift',[[-1,0,false],[1,0,false],[2,0]]),0);
    assert.equal(fly('drift',[[-1,0,false],[0,0,false],[1,0]]),0);
});
