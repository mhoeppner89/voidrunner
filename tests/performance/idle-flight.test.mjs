import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {GameUI} from '../../src/game/ui.js';

test('idle drone bays skip step geometry but still settle changes and shared turret assignments', t => {
    const s = session();
    s.asteroids = [];
    s.initializeMiningDrones();
    s.initializePdcDrones();
    const mining = t.mock.method(s, 'prepareMiningDroneContext');
    const support = t.mock.method(s, 'preparePdcDroneContext');
    const bay = s.save.player.outfitting.loadouts[s.save.player.shipId].droneBays[0];
    const change = t.mock.method(s, 'setDroneBayMode', () => { delete bay.pendingMode; });
    bay.pendingMode = 'pdc';
    for (let i=0; i<60; i++) {
        s.updateMiningDrones(1/60);
        s.updatePdcDrones(1/60);
    }
    assert.equal(mining.mock.callCount(), 0);
    assert.equal(support.mock.callCount(), 0);
    assert.equal(change.mock.callCount(), 1);
    s.pdcAssignments.set('spent', {until:Infinity});
    s.updatePdcDrones(1/60);
    assert.equal(s.pdcAssignments.size, 0);
    assert.equal(support.mock.callCount(), 1);
    s.miningDroneActionState();
    assert.equal(mining.mock.callCount(), 1, 'commands still get fresh positions');
});

test('a pooled mission marker only changes visibility when entering or leaving the HUD', () => {
    let hidden = false, writes = 0;
    const element = {
        dataset:{}, style:{setProperty() {}}, classList:{toggle() {}},
        get hidden() {return hidden;}, set hidden(value) {hidden=value; writes++;}
    };
    const ui = {el:() => ({children:[element]})};
    const update = markers => GameUI.prototype.updateMissionMarkers.call(ui, markers);
    for (let x=0; x<60; x++) update([{x,y:42,angle:10}]);
    assert.equal(writes, 0);
    assert.equal(element.style.transform, 'translate(59px,42px)');
    update([]); update([]);
    assert.equal(hidden, true);
    update([{x:45,y:42}]);
    assert.equal(hidden, false);
    assert.equal(writes, 2);
});
