import test from 'node:test';
import assert from 'node:assert/strict';
import {SYSTEM_IDS,JUMP_ROUTES} from '../../src/game/galaxy.js';
import {LOCATIONS} from '../../src/game/data.js';
import {MARCH_SERVICES} from '../../src/game/marchTrafficData.js';
import {buildAtlas} from '../../tools/playtest/system-atlas/model.js';

test('atlas covers flight locations, both ends of every route and each local service',()=>{
    const atlas=buildAtlas();
    const ids=list=>list.map(x=>x.id).sort();
    assert.deepEqual(ids(atlas.systems),[...SYSTEM_IDS].sort());
    assert.deepEqual(ids(atlas.links),ids(JUMP_ROUTES));
    assert.deepEqual(ids(atlas.services),ids(MARCH_SERVICES));
    for (const s of atlas.systems) {
        assert.deepEqual(ids(s.locations),ids(Object.values(LOCATIONS).filter(l=>l.systemId===s.id)));
        assert.deepEqual(ids([...s.targets,...s.scenery,...s.hidden]), ids(s.locations));
        assert.ok(s.ports.every(p=>s.targets.includes(p)));
        assert.ok(s.hidden.every(l=>l.discoveryRouteId));
        for (const l of s.locations.filter(l=>l.kind==='planet'&&!l.dockRadius))
            assert.ok((l.surfaceLandingPortIds?.length ? s.targets : s.scenery).includes(l),l.id);
        for (const p of s.ports.filter(l=>l.surfaceHostId))
            assert.ok(!atlas.checks.some(c=>c.system===s.id && c.kind==='Arrival intersects clearance' && c.message.startsWith(p.name+' / ')),p.id);
        assert.deepEqual(ids(s.gates),JUMP_ROUTES.filter(r=>r.systemIds.includes(s.id)).map(r=>r.endpoints[s.id]).sort());
        assert.deepEqual(ids(s.routes.filter(r=>!r.charted)),ids(JUMP_ROUTES.filter(r=>r.kind==='ungated'&&r.systemIds.includes(s.id))));
        assert.deepEqual(ids(s.services),ids(MARCH_SERVICES.filter(v=>v.itinerary.some(stop=>stop.systemId===s.id))));
        for(const service of s.services) {
            assert.ok(service.stops.some(id=>LOCATIONS[id]?.systemId===s.id),service.id);
            assert.ok(s.lanes.some(l=>l.service===service.id),service.id);
        }
        assert.ok(s.area>0 && Number.isFinite(s.expected));
    }
});
