import test from 'node:test';
import assert from 'node:assert/strict';
import {career} from '../helpers/crew.mjs';
import {LOCATIONS, DOCK_LOCATION_IDS} from '../../src/game/data.js';
import {createNewSave, hydrateSave} from '../../src/game/save.js';
import {GameUI} from '../../src/game/ui.js';

function chartFixture(s,ctx) {
    const noop = () => {}, chart = {};
    const panel = {classList:{remove:noop},querySelector:selector => selector === '.sector-system-map' ? chart : null};
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
        observe(target) { assert.equal(target,chart); }
        disconnect() {}
    };
    ctx.after(() => {
        if (original) globalThis.ResizeObserver = original;
        else delete globalThis.ResizeObserver;
    });
    const ui = Object.assign(Object.create(GameUI.prototype),{root:{querySelector:()=>panel},save:s.save,
        hidePause:noop,hideShipMenu:noop,setMapView:noop,showGalaxySector:noop,updateOrientationNotice:noop});
    return {ui,panel};
}

test('every gate exit has a clear default leg to a port or a different public gate', () => {
    const s = career(), p = s.save.player;
    p.dockedAt = undefined;
    for (const gate of Object.values(LOCATIONS).filter(l => l.kind === 'jump-point')) {
        p.systemId = gate.systemId;
        const exit = Math.max(180, gate.radius * .82);
        p.position = gate.position.map(v => v * (1 - exit / Math.hypot(...gate.position)));
        const id = s.arrivalTargetId(gate), site = LOCATIONS[id];
        assert.equal(site.systemId, gate.systemId);
        assert.notEqual(id, gate.id);
        assert.ok(DOCK_LOCATION_IDS.includes(id) || site.kind === 'jump-point' && !site.discoveryRouteId, id);
        assert.equal(s.hyperdriveBlockReason(site,true), null, gate.id+' to '+id);
    }
});

test('a restored pilot can open the map and HUD, skip scenery and track a distant objective', ctx => {
    const save = createNewSave(718,{tutorial:false}), body = 'slatefall:gable';
    Object.assign(save.player,{systemId:'slatefall',dockedAt:undefined,lastDockedAt:'claim-step',navTargetId:body,currentTargetId:body});
    const s = career(hydrateSave(save)), p = s.save.player;
    s.renderer.projectTargetToScreen = () => ({x:200,y:200,visible:true});
    s.renderer.viewportWidth = 900;
    s.renderer.viewportHeight = 600;
    assert.doesNotThrow(() => s.buildHudModel());
    const {ui,panel} = chartFixture(s,ctx);
    const map = () => {ui.showMap(s.buildNavigationMapModel());return panel.innerHTML;};
    assert.match(map(), /data-scenery-id="slatefall:gable"/);
    assert.doesNotMatch(panel.innerHTML, /data-map-target-id="slatefall:gable"/);
    assert.equal(s.setNav(body), false);
    assert.equal(s.setDestination('crosswind:bale'), false);
    s.selectTarget('location',body,'visual');
    assert.notEqual(p.currentTargetId, body);
    p.position = [...LOCATIONS[body].position];
    assert.equal(s.nearestInstance(p.position),body);
    assert.ok(!s.radarContacts().some(c => c.id === body));
    assert.ok(!s.targetCandidates().some(c => c.id === body));
    p.position = [0,0,0];
    s.save.activeMissions.push({kind:'bounty',targetZone:body});
    assert.ok(s.radarContacts().some(c => c.id === body));
    assert.match(map(), /data-map-target-id="slatefall:gable"/);
    s.selectTarget('location',body,'map');
    assert.equal(s.hyperdriveDestination().id, body);
    s.save.activeMissions.pop();
    s.autopilot = true;
    assert.notEqual(s.hyperdriveDestination().id, body);
    assert.equal(s.autopilot, false);
    assert.equal(p.currentTargetId, undefined);
});

test('remote maps in both languages distinguish all nine shared port and body names', async ctx => {
    const {setLanguage, getLanguage} = await import('../../src/game/i18n.js');
    const original = getLanguage();
    const s = career(), {ui,panel} = chartFixture(s,ctx);
    const model = s.buildNavigationMapModel();
    const bodies = Object.values(LOCATIONS).filter(l => l.kind === 'planet' && !l.dockRadius);
    const pairs = bodies.map(body => [body, DOCK_LOCATION_IDS.find(id =>
        LOCATIONS[id].systemId === body.systemId && LOCATIONS[id].shortName === body.shortName)]).filter(([,port]) => port);
    assert.equal(pairs.length, 9);
    try {
        for (const language of ['en','de']) {
            setLanguage(language);
            for (const [body,port] of pairs) {
                ui.showMap(model, port);
                const kind = body.bodyKind.endsWith('-moon') ? (language === 'de' ? 'Mond' : 'Moon') : 'Planet';
                const selectable = !!body.surfaceLandingPortIds?.length;
                const label = body.name+' · '+kind;
                assert.ok(panel.innerHTML.includes(selectable ? '<b>'+label+'</b>' : '>'+label+'</span>'), body.id);
                assert.ok(panel.innerHTML.includes('data-map-target-id="'+port+'"'), port);
                assert.equal(panel.innerHTML.includes('data-map-target-id="'+body.id+'"'),selectable,body.id);
                for (const id of body.surfaceLandingPortIds)
                    assert.ok(panel.innerHTML.includes('data-map-target-id="'+id+'"'),id);
            }
        }
    } finally { setLanguage(original); }
});
