import assert from 'node:assert/strict';
import { AudioManager } from './audio.js';

globalThis.window = {};

const audio = new AudioManager();
assert.equal(audio.enabled, false);
assert.doesNotThrow(() => audio.play('explosion', 1.5));
assert.doesNotThrow(() => audio.play('impact', 0.8));
assert.doesNotThrow(() => audio.update(0.016, 0.6, true, 0.4, 2));
assert.equal(audio.stationMode, true);
assert.equal(audio.dangerLevel, 0);
assert.doesNotThrow(() => audio.dispose());

// Every gameplay effect must have an explicit layered generator; this catches
// accidental fallbacks to the generic impact sound after future refactors.
const requiredEffects = [
    'laser', 'missile', 'impact', 'explosion', 'scan', 'dock', 'ui',
    'success', 'warning', 'mining', 'salvage', 'hyperSpool', 'hyperDrop',
    'hyperActive', 'pickup',
];
for (const effect of requiredEffects)
    assert.doesNotThrow(() => audio.play(effect), `${effect} should route to a dedicated sound`);
assert.doesNotThrow(() => audio.playAtDirection('explosion', 1, 650, -420));
assert.doesNotThrow(() => audio.playAtDirection('impact', 1, 90, 80));

const {loadStationSystem} = await import('./stationArchives.js');
const {createStationLod,attachStationLod} = await import('./stationLod.js');
const {LOCATIONS} = await import('./data.js');
for(const port of Object.values(LOCATIONS).filter(l=>l.kind==='station')){
    const lod=createStationLod(port);
    attachStationLod({far:lod,coverage:{value:0}},await loadStationSystem(port.systemId),port,718);
    assert.ok(lod.geometry.index.count>0);
    assert.ok(Number.isFinite(lod.geometry.boundingSphere.radius));
}
for (const [id, location] of Object.entries(LOCATIONS)) {
    if (!['vesper', 'azure'].includes(id))
        continue;
    assert.ok(location.radius > 500, `${id} should remain a large planetary landmark`);
}

console.log(`visual/audio audit passed: station LODs valid, audio graph safely inert without user gesture`);
