import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Quaternion } from 'three';
import { GameSession } from '../../src/game/game.js';
import { GameUI } from '../../src/game/ui.js';
import { LOCATIONS, hyperdriveArrivalRadius } from '../../src/game/data.js';
import { createNewSave, hydrateSave } from '../../src/game/save.js';
import { GATE_APERTURE } from '../../src/game/gateGeometry.js';
import { knownMarketQuotes, quoteCommodityTrade } from '../../src/game/economy.js';
import { getTutorialQuest } from '../../src/game/tutorialCampaign.js';
import { setLanguage } from '../../src/game/i18n.js';

// Exercise launch and the real flight loop without graphics, audio or storage.
const noop = () => {};
globalThis.window = { addEventListener: noop, removeEventListener: noop };
globalThis.requestAnimationFrame = noop;
const stub = values => new Proxy(values, { get: (obj, key) => key in obj ? obj[key] : noop });
function docked(tutorial = false) {
    const save = createNewSave(1, { tutorial });
    const ui = stub({ adventure: null, isTitleVisible: false, isModalOpen: false, commsMessage: null,
        root: { querySelectorAll: () => [], querySelector: noop }, planetTransitOverlay: null });
    const session = new GameSession(save, ui, noop, null, undefined, stub({ outputLatency: () => 0 }));
    session.renderer = stub({ renderer: null, preloadGlbShips: null, derelictCollisionObstacles: new Map(),
        stationColliders: new Map(), stationModels: new Map() });
    session.flightPrepared = true;
    session.persistSave = session.updateAssetWarmup = noop;
    session.combatEncounterScale = () => 0;
    return session;
}
function offer(id, destination, reward, quantity = 3) {
    return { id, origin: 'helix', kind: 'delivery', commodity: 'food', quantity, destination,
        reward, deposit: 100, status: 'offered', deadline: 500, guildRep: 1 };
}
function take(s, destination) {
    const job = offer('run-' + destination, destination, 500);
    s.save.world.offers.helix.push(job);
    assert.ok(s.acceptMission(job.id).ok);
}

test('a career checkpoint renews the periodic save interval only after writing', async () => {
    const s = docked();
    await s.launch();
    delete s.persistSave;
    const data = new Map();
    let writes = 0;
    try {
        s.save.world.time = 11.9;
        assert.equal(s.persistSave(), false);
        assert.equal(s.lastAutosaveAt, 0);
        window.localStorage = {getItem: key => data.get(key) ?? null, setItem(key, value) {
            writes++;
            data.set(key, value);
        }};
        assert.equal(s.persistSave(), true);
        assert.equal(s.lastAutosaveAt, 11.9);
        s.save.world.time = 12.2;
        s.updateSimulation(1/60, {});
        assert.equal(writes, 1, 'no second write just after the checkpoint');
        s.save.world.time = 24;
        s.updateSimulation(1/60, {});
        assert.equal(writes, 2, 'the periodic save still runs in quiet flight');
    } finally { delete window.localStorage; }
});

test('launch locks a delivery once, and a cleared lock still prevents landing', async () => {
    const s = docked(), p = s.save.player;
    take(s, 'rook');
    s.setMissionNavigation({ kind: 'bounty', targetZone: 'vesper' });
    await s.launch();
    assert.equal(p.navTargetId, 'rook');
    assert.equal(p.currentTargetId, 'rook');
    s.clearTarget();
    p.position = [...LOCATIONS.rook.position];
    p.velocity.fill(0);
    s.dockCandidate = () => 'rook';
    s.stationLandingClearanceId = 'rook';
    s.stationLandingClearanceGranted = true;
    s.autoDockCheck();
    assert.equal(p.dockedAt, undefined);
    assert.equal(p.currentTargetId, undefined);
});

test('manual course before or after accepting freight takes precedence, a default vector stays unlocked', async () => {
    for (const order of ['before', 'after', 'none']) {
        const s = docked(), p = s.save.player;
        if (order === 'before') s.selectTarget('location', 'azure', 'map');
        if (order !== 'none') take(s, 'rook');
        if (order === 'after') s.setDestination('azure');
        await s.launch();
        assert.ok(LOCATIONS[p.navTargetId]);
        assert.equal(p.currentTargetId, order === 'none' ? undefined : 'azure');
        if (order !== 'none') assert.equal(p.navTargetId, 'azure');
    }
});

test('a remote course follows the next gate until the final port is locked', async () => {
    const s = docked(), p = s.save.player;
    const id = 'dovetail-cooperative-plant';
    take(s, id);
    await s.launch();
    for (let hop = 0; hop < 3; hop++) {
        const gate = LOCATIONS[p.navTargetId];
        assert.equal(gate.kind, 'jump-point');
        assert.equal(p.currentTargetId, gate.id);
        assert.equal(s.save.world.plannedDestinationId, id);
        assert.ok(s.finishGalaxyJump({
            routeId: gate.routeId, fromSystemId: p.systemId, toSystemId: gate.destinationSystemId,
            fromLocationId: gate.id, toLocationId: gate.destinationLocationId,
        }, false, false, false));
    }
    assert.equal(p.navTargetId, id);
    assert.equal(p.currentTargetId, id);
    assert.equal(s.save.world.plannedDestinationId, null);
});

test('guided launch leaves Rin in charge of the lesson, not a freight offer or a hostile', async () => {
    const s = docked(true), p = s.save.player;
    getTutorialQuest(s.save).stepId = 'launch-helix';
    p.cargo.food = 16;
    s.save.activeMissions.push({ ...offer('ignored', 'rook', 500), status: 'active' });
    assert.ok(await s.launch());
    assert.equal(getTutorialQuest(s.save).stepId, 'fly-vesper');
    assert.equal(p.navTargetId, 'vesper');
    assert.equal(p.currentTargetId, 'vesper');
});

test('Rin stays on the wing through an immediate Vesper jump at launch thrust',async()=>{
    const s=docked(true), p=s.save.player;
    getTutorialQuest(s.save).stepId='launch-helix';
    p.cargo.food=16;
    await s.launch();
    const wing=s.ships.find(h=>h.tutorialCompanion);
    assert.ok(wing);
    const tick=s.updateSimulation.bind(s);
    let farthest=0;
    s.updateSimulation=(dt,actions)=>{
        tick(dt,actions);
        farthest=Math.max(farthest,Math.hypot(...wing.position.map((x,i)=>x-p.position[i])));
        assert.equal(s.flightCue,undefined);
    };
    flyToDrop(s);
    assert.ok(farthest<240,'Rin fell behind by '+farthest);
    assert.ok(s.ships.includes(wing));
    assert.ok(getTutorialQuest(s.save).flags.vesperDropAt>0);
});

const step = 1 / 60;
function flyToDrop(s) {
    const p = s.save.player, target = LOCATIONS[p.navTargetId];
    const direction = new Vector3(...target.position).sub(new Vector3(...p.position)).normalize();
    new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), direction).toArray(p.rotation);
    s.toggleHyperdrive();
    assert.ok(s.autopilot, s.hyperdriveStatus);
    for (let i = 0; i < 1800 && s.autopilot; i++) s.updateSimulation(step, {});
    assert.equal(s.autopilot, false);
    return target;
}
function approach(s, target, waiting) {
    const p = s.save.player, center = new Vector3(...target.position), pos = new Vector3();
    let ticks = 0;
    while (waiting() && ticks < 1800) {
        const gap = pos.fromArray(p.position).distanceTo(center) - (target.dockRadius ?? 0);
        const brake = gap < 115;
        s.updateSimulation(step, { throttleSet: brake ? .2 : 1, afterburner: !brake && Math.hypot(...p.velocity) > 44 });
        ticks++;
    }
    return ticks * step;
}

test('a loaded Hestia must fly through the armed gate before the destination locks', async () => {
    const s = docked(), p = s.save.player;
    take(s, 'march-breakwater-bastion');
    await s.launch();
    assert.equal(p.navTargetId, p.currentTargetId);
    const start = new Vector3(...p.position);
    const gate = flyToDrop(s);
    assert.equal(gate.kind, 'jump-point');
    const center = new Vector3(...gate.position);
    const entry = new Vector3(...p.position).sub(center);
    assert.ok(entry.dot(start.sub(center)) > 0, 'drop on the incoming face of the gate');
    assert.ok(Math.abs(entry.length() - 500) < 0.01);
    assert.equal(s.armedJumpPointId, gate.id);
    assert.ok(!s.galaxyJump);
    const atRange = d => new Vector3(...gate.position).addScaledVector(new Vector3(...gate.position).normalize(), d);
    assert.equal(s.readyJumpPoint(atRange(999))?.id, gate.id);
    assert.equal(s.readyJumpPoint(atRange(1002)), undefined);
    const sounds=[],arrivals=[];
    let raids=0;
    s.spawnJumpPointPirates=()=>{raids++;return false;};
    const tutorial=s.handleTutorialEvent.bind(s);
    s.handleTutorialEvent=(event,payload)=>{
        if(event==='system-arrived')arrivals.push(payload.locationId);
        return tutorial(event,payload);
    };
    s.audio.play=id=>sounds.push({id,time:s.save.world.time,range:new Vector3(...p.position).distanceTo(center)});
    const seconds = approach(s, gate, () => !s.galaxyJump);
    assert.ok(seconds > 7 && seconds < 10, seconds);
    const arrival=LOCATIONS[gate.destinationLocationId];
    const axis=new Vector3(...arrival.position).normalize(), origin=new Vector3(...arrival.position);
    const axial=()=>new Vector3(...p.position).sub(origin).dot(axis);
    const cue=sounds.filter(c=>c.id==='gateEnter');
    assert.equal(cue.length,1);
    assert.ok(!sounds.some(c=>c.id==='hyperActive'));
    const swell=sounds.filter(c=>c.id==='gateSwell'),cross=sounds.filter(c=>c.id==='gateCross');
    assert.equal(swell.length,1);
    assert.equal(cross.length,1);
    // The swell starts 1.2 s out at the current closing speed. This pilot
    // brakes on the final approach, so the plane arrives later, never sooner.
    const lead=cross[0].time-swell[0].time;
    assert.ok(lead>=1.2-1/60 && lead<3,lead);
    assert.ok(cue[0].range<=gate.radius*.515 && cue[0].range>gate.radius*.515-2);
    assert.ok(cue[0].time<s.galaxyJump.startedAt);
    assert.equal(p.systemId,arrival.systemId);
    assert.equal(raids,0);
    assert.deepEqual(arrivals,[]);
    s.save.world.memoryArrival={at:Infinity};
    assert.equal(s.save.world.pendingJump.toLocationId,arrival.id);
    const startDistance=axial(),velocity=p.velocity.slice();
    assert.ok(startDistance<=0 && startDistance>-2);
    assert.ok(new Vector3(...p.prevPosition).sub(origin).dot(axis)>0);
    assert.ok(new Vector3(...velocity).dot(axis)<0);
    assert.ok(new Vector3(0,0,-1).applyQuaternion(new Quaternion(...p.rotation)).dot(axis)<-.9999);
    for(let i=1;i<=18;i++){
        assert.equal(s.hyperdriveFxState().fx,'gate');
        s.handleActions({autopilot:true});
        assert.ok(s.galaxyJump.emerging);
        s.updateSimulation(step,{});
        assert.ok(Math.abs(axial()-startDistance-i*step*new Vector3(...velocity).dot(axis))<1e-6);
        assert.deepEqual(p.velocity,velocity);
    }
    assert.equal(s.galaxyJump,null);
    assert.equal(s.autopilot,false);
    assert.equal(s.save.world.pendingJump,null);
    assert.equal(raids,1);
    assert.deepEqual(arrivals,[arrival.id]);
    assert.notEqual(s.save.world.memoryArrival?.at,Infinity,'the new system replaces the old memory schedule');
    assert.equal(sounds.filter(c=>c.id==='hyperDrop').length,0,'the crossing carries the arrival');
    assert.equal(p.navTargetId, 'march-breakwater-bastion');
    assert.equal(p.currentTargetId, p.navTargetId);
    s.updateSimulation(step,{});
    assert.match(s.hyperdriveStatus,/JUMP COMPLETE|SPRUNG ABGESCHLOSSEN/);
    assert.equal(s.armedJumpPointId,null);
    assert.equal(s.startGalaxyJump(arrival),false,'still inside the arrival aperture');
    assert.ok(!sounds.some(c=>c.id==='hyperSpool'));
    const radius=arrival.radius*GATE_APERTURE;
    for(let i=0;i<600 && !s.armedJumpPointId;i++){
        s.updateSimulation(step,{throttleSet:1});
        assert.equal(p.systemId,arrival.systemId,'emergence drift must never jump');
        assert.equal(s.galaxyJump,null);
        if(new Vector3(...p.position).distanceTo(origin)<=radius)
            assert.equal(s.armedJumpPointId,null);
    }
    assert.equal(s.save.world.arrivalGateId,undefined);
    assert.equal(s.armedJumpPointId,arrival.id);
    assert.ok(Math.abs(axial())<radius+2,'re-arm on the first step clear of the sphere');
    assert.equal(sounds.filter(c=>c.id==='gateCross').length,1);

    // Turn the pilot straight back at the first opportunity. Let the
    // normal fixed-step crossing and arrival handlers do both transfers.
    new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),axis).toArray(p.rotation);
    axis.clone().multiplyScalar(50).toArray(p.velocity);
    p.angularVelocity.fill(0);
    for(let i=0;i<600 && !s.galaxyJump;i++)s.updateSimulation(step,{throttleSet:1});
    assert.equal(p.systemId,gate.systemId);
    assert.equal(s.galaxyJump.toLocationId,gate.id);
    for(let i=0;i<18;i++)s.updateSimulation(step,{});
    assert.equal(s.galaxyJump,null);
    assert.equal(s.save.world.arrivalGateId,gate.id);
    assert.equal(sounds.filter(c=>c.id==='gateCross').length,2);
    assert.equal(raids,2);
    assert.deepEqual(arrivals,[arrival.id,gate.id]);
});

test('saved arrival protection expires on either side of the aperture, including before the first tick',()=>{
    const gate=LOCATIONS['verge-meridian-point'];
    const direction=new Vector3(...gate.position).normalize();
    for(const side of [-1,1])for(const extra of [-.01,.01]){
        const s=docked(), save=s.save;
        save.player.dockedAt=undefined;
        save.player.position=new Vector3(...gate.position)
            .addScaledVector(direction,side*(gate.radius*GATE_APERTURE+extra)).toArray();
        save.world.arrivalGateId=gate.id;
        s.save=hydrateSave(save);
        assert.equal(s.startGalaxyJump(gate),extra>0);
        assert.equal(s.save.world.arrivalGateId,extra>0?undefined:gate.id);
    }
});

for (const id of ['vesper', 'azure']) test(id + ' has a roughly 15 second glide including braking', async () => {
    const s = docked(), p = s.save.player;
    s.setDestination(id);
    await s.launch();
    const planet = flyToDrop(s);
    assert.equal(planet.id, id);
    assert.ok(hyperdriveArrivalRadius(planet) > planet.dockRadius);
    const seconds = approach(s, planet, () => !p.dockedAt);
    assert.equal(p.dockedAt, id);
    assert.ok(seconds > 14 && seconds < 17, seconds);
});

function board(save) {
    setLanguage('en');
    return Object.assign(Object.create(GameUI.prototype), { save, dockLocation: 'helix', missionBoardTab: 'available' });
}
test('available jobs put affordable local runs together and retain taken rows without changing the saved board', () => {
    const s = docked(), ui = board(s.save);
    const race = s.save.world.offers.helix.find(m => m.kind === 'race');
    const jobs = s.save.world.offers.helix = [race, offer('heavy', 'azure', 12000, 31),
        offer('remote', 'march-breakwater-bastion', 9000), offer('small', 'rook', 400),
        offer('other', 'vesper', 500), offer('best', 'rook', 600)];
    const original = jobs.map(m => m.id);
    const html = ui.renderMissions();
    assert.deepEqual([...html.matchAll(/data-mission-select="([^"]+)"/g)].map(m => m[1]),
        ['best', 'small', 'other', 'remote', 'heavy', race.id]);
    assert.deepEqual(jobs.map(m => m.id), original);
    assert.match(html, /2 jobs/);
    assert.match(html, /Needs 3 · 30 free/);
    assert.ok(s.acceptMission('best').ok);
    const updated = ui.renderMissions();
    assert.match(updated, /TAKEN/);
    assert.match(updated, /Needs 3 · 27 free/);
    assert.doesNotMatch(updated, /data-mission-id="best"/);
    assert.equal(ui.missionBoardCounts().offers.length, 5);
    assert.equal(ui.missionBoardCounts().active.length, 1);
});

test('the first trade tip fits the starter and stays local, and a closed gate excludes all remote tips', () => {
    const save = createNewSave(1, { tutorial: true }), ui = board(save);
    const quest = getTutorialQuest(save);
    quest.stepId = 'earn-standing';
    for (const open of [false, true]) {
        quest.flags.gateOpen = open;
        const routes = ui.barTradeRoutes(), first = routes[0];
        assert.equal(LOCATIONS[first.destinationId].systemId, save.player.systemId);
        assert.ok(first.profitPerUnit > 0);
        assert.ok(quoteCommodityTrade(save, 'helix', first.commodityId, 'buy', 1).ok);
        if (!open) assert.ok(routes.every(r => LOCATIONS[r.destinationId].systemId === save.player.systemId));
        ui.rememberTradeTip(first);
        const quote = knownMarketQuotes(save, first.commodityId, 'helix').find(q => q.locationId === first.destinationId);
        assert.equal(quote.price, first.sellPrice);
        assert.equal(quote.seenAt, save.world.time);
    }
});
