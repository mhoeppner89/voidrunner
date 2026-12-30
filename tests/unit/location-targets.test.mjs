import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_NAV_LOCATION_BY_SYSTEM, DOCK_LOCATION_IDS, LOCATIONS, locationIdsForSystem} from '../../src/game/data.js';
import {SYSTEM_IDS} from '../../src/game/galaxy.js';
import {locationTargetable, resolveLocationId, targetIdsForSystem} from '../../src/game/locationTargets.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {RELAY} from '../../src/game/storyCampaign.js';

test('free flight offers only ports, public jumps, scans, race fields and salvage sites', () => {
    const save = createNewSave(718, {tutorial:false});
    const sites = new Set(['shardbelt','mourning-line','wardline-minefield','wardline:picket-recorder',
        'coppercut:crucible','keelworks:battleship-berth','keelworks:outer-ice-belt','kestrel-gap:kestrel-belt']);
    for (const system of SYSTEM_IDS) {
        const ids = targetIdsForSystem(system, save);
        assert.ok(ids.includes(DEFAULT_NAV_LOCATION_BY_SYSTEM[system]), system);
        for (const id of locationIdsForSystem(system)) {
            const site = LOCATIONS[id];
            const active = DOCK_LOCATION_IDS.includes(id) || sites.has(id) || !!site.scanRouteId
                || site.kind === 'jump-point' && !site.discoveryRouteId;
            assert.equal(ids.includes(id), active, id);
            if (site.kind === 'planet' && !site.dockRadius) {
                assert.equal(locationTargetable(site,save),!!site.surfaceLandingPortIds?.length,id);
                assert.ok(!ids.includes(id), 'cycle and radar list the pad only: '+id);
            }
            if (site.kind === 'field' && site.surfaceLandingPortIds?.length) {
                assert.equal(locationTargetable(site,save),false,id);
                assert.equal(resolveLocationId(id,save),id);
            }
        }
    }
});

test('a live objective can promote scenery without revealing an undiscovered passage', () => {
    const save = createNewSave(718, {tutorial:false});
    const can = id => locationTargetable(LOCATIONS[id], save);
    const signal = 'dovetail:foundry-recorder', passage = 'dovetail--argent-point';
    assert.ok(can(signal) && !can(passage) && !can(RELAY));
    save.world.scannedNodes.push(signal);
    save.world.discoveredRouteIds.push(LOCATIONS[signal].scanRouteId);
    assert.ok(!can(signal) && can(passage));
    save.story.ch1.step = 3;
    assert.ok(can(RELAY));
    save.story.ch1.step = 4;
    assert.ok(!can(RELAY));
    for (const job of [{kind:'survey',destination:'longwatch:cusp-receiver'},
        {kind:'bounty',targetZone:'needlepoint:blind-vault',hideout:true},
        {kind:'bounty',targetZone:'slatefall:gable',laneFrom:'claim-step'}]) {
        const id = job.targetZone ?? job.destination;
        assert.ok(!can(id));
        save.activeMissions.push(job);
        assert.ok(can(id));
        save.activeMissions.pop();
        assert.ok(!can(id));
    }
    save.world.depletedWrecks['wardline:picket-recorder'] = 0;
    save.world.depletedWrecks['crucible-drive-spindle'] = 0;
    save.world.drydockPalletsIssued = true;
    assert.ok(can('coppercut:crucible'), 'the industrial belt still has mineable seams');
    for (const id of ['wardline:picket-recorder','wardline-minefield','keelworks:battleship-berth'])
        assert.ok(!can(id), id);
});

test('hydration replaces stale locks and remote plans after restoring active work', () => {
    const save = createNewSave(718, {tutorial:false});
    Object.assign(save.player, {systemId:'crosswind',dockedAt:undefined,navTargetId:'crosswind:turntable',currentTargetId:'crosswind:bale'});
    Object.assign(save.world, {plannedSystemId:'meridian',plannedDestinationId:'meridian:prax'});
    const restored = hydrateSave(save);
    assert.equal(restored.player.navTargetId, 'march-crosswind-exchange');
    assert.equal(restored.player.currentTargetId, restored.player.navTargetId);
    assert.equal(restored.world.plannedDestinationId, null);
    save.activeMissions.push({id:'job',status:'active',kind:'survey',destination:'crosswind:turntable',origin:'turntable-mooring'});
    assert.equal(hydrateSave(save).player.navTargetId, 'crosswind:turntable');
});
