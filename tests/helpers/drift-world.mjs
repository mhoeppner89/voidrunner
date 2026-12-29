import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { fieldWorld } from './field-world.mjs';
import { finishMatchDeployment } from './multiplayer.mjs';
import { createMultiplayerMatch } from '../../src/game/multiplayer/matchRules.js';
import { prepareDriftField } from '../../src/game/multiplayer/driftLayout.js';
import { MatchWorld } from '../../src/game/multiplayer/matchWorld.js';

export function raid(count=1, seed=718, rivals=true, {practice=true,driftSeed}={}) {
    const session = fieldWorld(seed, {arena:true});
    session.renderer.updateWorld = () => {};
    const match = createMultiplayerMatch({hostId:'host',seed,settings:{mode:'drift',siteId:'mourning-carrier',friendlyFire:rivals,driftPractice:practice}});
    if(driftSeed!=null)match.driftSeed=driftSeed;
    for (let n=1;n<count;n++) assert.ok(match.addPlayer('g'+n,'Pilot '+n).ok);
    for(const pilot of match.connectedHumans()) assert.ok(match.driftReady(pilot.id,{shipId:'wayfarer',gear:{guns:null,utility:null},ready:true}).ok);
    assert.ok(match.start('host').ok);
    prepareDriftField(session,match);
    session.stageArenaSite('mourning-carrier');
    const world = new MatchWorld(match,session,()=>{},()=>{});
    for(const actor of world.actors()) assert.ok(world.spawn(actor));
    assert.ok(world.drift.stage());
    finishMatchDeployment(world);
    world.step();
    return world;
}
export function approach(actor,gate,distance) {
    new Vector3().fromArray(gate.position).addScaledVector(new Vector3().fromArray(gate.axis),distance).toArray(actor.position);
}
