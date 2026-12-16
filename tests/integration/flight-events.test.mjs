import test from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../helpers/session.mjs';
import {hydrateSave} from '../../src/game/save.js';
import {combatWreckNode, recoverWreckEntry} from '../../src/game/careerLoot.js';
import {knownMarketQuotes, liveBid, SYNDICATE_DEN_FAVOR} from '../../src/game/economy.js';
import {completeMissionsAtDock, warrantFormation} from '../../src/game/missions.js';
import {DISTRESS_VARIANT_IDS, distressDialogue, distressJournal, routeTerms} from '../../src/game/distressData.js';

function flight() {
    const s = session();
    s.arena = null;
    s.save.world.time = 100;
    s.wreckNodes = [];
    s.hyperdriveInterceptIds = new Set();
    s.persistSave = () => s.snapshotDistressActors(s.save.world.distress?.active);
    s.renderer.setTarget = () => {};
    s.ui.logCommsLine = () => {};
    s.lineBlocked = () => false;
    s.canTargetShip = () => true;
    s.initializeDistress();
    return s;
}

function tick(s) {
    s.save.world.time += .6;
    s.updateDistress();
}

function advanceGroups(s, side='pirates') {
    for (let i=0;i<5 && s.save.world.distress.active;i++) {
        for(const h of s.ships) if (h.faction===side && h.role!=='bounty') h.surrendered=true;
        s.save.world.time+=5;
        tick(s);
    }
}

function reload(s) {
    s.persistSave();
    const next = flight();
    next.save = hydrateSave(JSON.parse(JSON.stringify(s.save)));
    next.wreckNodes = Object.values(next.save.world.combatWrecks ?? {}).map(combatWreckNode);
    next.initializeDistress();
    tick(next);
    return next;
}

test('a mid-leg offer waits for clear space and remembers passes across reloads', () => {
    let s = flight();
    s.autopilot = true;
    s.hyperdriveFx = 'active';
    s.save.world.time = s.save.world.distress.nextAt;
    s.hyperdriveEncounterAt = s.save.world.time + 4;
    tick(s);
    assert.equal(s.save.world.distress.active, null);
    s.hyperdriveEncounterAt = null;
    s.projectiles = [{targetId:'player', life:.5}];
    tick(s);
    assert.equal(s.save.world.distress.active, null);
    s.projectiles = [];
    s.distressEscapeLeg = true;
    tick(s);
    assert.equal(s.save.world.distress.active, null);
    s.distressEscapeLeg = false;
    for (const flags of [{hostile:true}, {jumpPursuit:{}}, {inspection:{}}, {pendingMug:{}}, {missionId:'warrant'}]) {
        s.ships = [{hull:50, position:[4000, 0, 0], ...flags}];
        tick(s);
        assert.equal(s.save.world.distress.active, null);
    }
    s.ships = Array.from({length: 20}, () => ({hull:50, position:[30000, 0, 0]}));
    const {credits, reputation} = structuredClone(s.save.player);
    const last = {};
    let previous;
    for (let i=0; i<20; i++) {
        tick(s);
        const {variant, createdAt} = s.save.world.distress.active;
        assert.notEqual(variant, previous);
        assert.ok(createdAt - (last[variant] ?? -Infinity) >= 900);
        last[variant] = createdAt;
        previous = variant;
        assert.equal(s.chooseDistress('pass').ok, true);
        assert.equal(s.autopilot, true);
        assert.deepEqual(s.save.player.reputation, reputation);
        assert.equal(s.save.player.credits, credits);
        if (i===4) {
            s = reload(s);
            assert.deepEqual(s.save.world.distress.offeredAt, last);
            s.autopilot = true;
            s.hyperdriveFx = 'active';
        }
        s.save.world.time = s.save.world.distress.nextAt;
    }
    assert.ok(Object.keys(last).length > 5);
    assert.equal(last.handoff, undefined);
});

test('a saved pickup offers the same free choice again without advancing its counter', () => {
    const s = flight();
    assert.ok(s.beginDistressPickup());
    const original = s.save.world.distress.active;
    const loaded = reload(s);
    assert.equal(loaded.save.world.distress.active.id, original.id);
    assert.equal(loaded.save.world.distress.counter, 1);
    assert.equal(loaded.chooseDistress('pass').ok, true);
    assert.equal(loaded.save.world.distress.active, null);
});

test('only an unlocked den in this system can receive a handoff', () => {
    const s = flight();
    const {world} = s.save;
    world.distress.offeredAt = Object.fromEntries(DISTRESS_VARIANT_IDS.filter(id=>id!=='handoff').map(id=>[id,100]));
    world.underworld = {haven: SYNDICATE_DEN_FAVOR, rook: SYNDICATE_DEN_FAVOR - 1};
    assert.equal(s.beginDistressPickup(), false);
    world.underworld.rook++;
    assert.equal(s.beginDistressPickup(), true);
    assert.equal(world.distress.active.variant, 'handoff');
    assert.equal(world.distress.active.progress.port, 'rook');
});

test('a blocked formation waits intact, then every new contact clears the obstacle', () => {
    for (const variant of ['handoff','skirmish','recorder','sighting']) {
        const s = flight();
        s.save.world.underworld = {rook: SYNDICATE_DEN_FAVOR};
        s.obstacles = [{x:0, y:0, z:0, collisionRadius:3000}];
        s.debugStartDistress(variant, 1, {distance:800, seed:18});
        const event = s.save.world.distress.active;
        if (variant === 'sighting') assert.equal(s.chooseDistress('chase').ok, false);
        assert.equal(s.ships.length, 0);
        assert.equal(s.wreckNodes.length, 0);
        s.obstacles = [{x:800, y:0, z:0, collisionRadius:80}];
        tick(s);
        if (variant === 'sighting') assert.equal(s.chooseDistress('chase').ok, true);
        const contacts = [...s.ships, ...s.wreckNodes];
        assert.ok(contacts.length, variant);
        for (const {position:[x,y,z]} of contacts)
            assert.ok(Math.hypot(x-800,y,z) >= 115, variant);
    }
});

test('both skirmish sides fight, remember the choice and pay once at the regional rate', () => {
    for (const side of ['concord','pirates']) {
        let s = flight();
        s.debugStartDistress('skirmish', 0, {seed:17});
        for (const ship of s.ships) {
            assert.equal(ship.hostile, false);
            assert.ok(s.resolveShipTarget(ship));
            assert.equal(ship.targetId, s.ships.find(other=>other.faction!==ship.faction).id);
        }
        const {credits, reputation} = structuredClone(s.save.player);
        assert.ok(s.chooseDistress(side).ok);
        assert.equal(s.chooseDistress(side).ok, false);
        s.ships[0].hull = 42;
        s = reload(s);
        assert.equal(s.ships[0].hull, 42);
        const enemy = s.ships.find(ship=>ship.hostile);
        assert.notEqual(enemy.faction, side);
        assert.equal(enemy.distressTargetId, 'player');
        if(side==='concord'){
            const wing=s.ships.find(h=>h.hostile && h.attackRole==='flank');
            assert.ok(s.ships.some(h=>h.faction===side && h.id===wing?.distressTargetId));
        }
        assert.equal(s.save.player.reputation[side], reputation[side]+2);
        assert.equal(s.save.player.reputation[enemy.faction], reputation[enemy.faction]-4);
        s.careerRegionAt = () => ({danger:.8});
        enemy.surrendered = true;
        tick(s);
        assert.equal(s.save.player.credits,credits);
        advanceGroups(s,enemy.faction);
        assert.equal(s.save.player.credits, credits + 1200);
        assert.equal(reload(s).save.player.credits, credits + 1200);
    }
    const s = flight();
    s.debugStartDistress('skirmish', 1, {seed:18});
    const before = structuredClone(s.save.player.reputation);
    s.ships[0].hull = 0;
    tick(s);
    advanceGroups(s);
    assert.deepEqual(s.save.player.reputation, before);
    assert.equal(s.save.world.distress.history[0].reward, 0);
});

test('a handoff posts a real bond, survives reload and can be delivered or seized', () => {
    let s = flight();
    s.save.world.underworld = {rook: SYNDICATE_DEN_FAVOR};
    s.debugStartDistress('handoff', 1, {seed:12});
    const terms = routeTerms(s.save.world.distress.active, s.save);
    s = reload(s);
    const credits = s.save.player.credits;
    s.save.player.cargo.ore = 1000;
    assert.equal(s.chooseDistress('take-cargo').ok, false);
    assert.equal(s.save.player.credits, credits);
    delete s.save.player.cargo.ore;
    assert.equal(s.chooseDistress('take-cargo').ok, true);
    assert.equal(s.chooseDistress('take-cargo').ok, false);
    assert.equal(s.save.player.credits,credits);
    for(let i=0;i<24;i++)tick(s);
    s = reload(s);
    assert.equal(s.save.player.credits, credits - terms.deposit);
    assert.equal(s.save.activeMissions[0].kind, 'smuggle');
    assert.equal(s.save.player.sealedCargo[0].smuggled, true);
    const bust = reload(s);
    bust.sayPilotLine = () => {};
    bust.bustSmuggler({name:'Patrol', proxRng:()=>0});
    assert.equal(bust.save.activeMissions.length, 0);
    assert.equal(bust.save.player.sealedCargo.length, 0);
    assert.ok(bust.save.player.credits < credits - terms.deposit);
    completeMissionsAtDock(s.save, 'rook');
    assert.equal(s.save.player.sealedCargo.length, 0);
    assert.equal(s.save.player.credits, credits + terms.reward);
});

test('scan and salvage recover the original bid and date, with a seeded ambush on salvage', () => {
    for (const seed of [1,18]) {
        let s = flight();
        s.debugStartDistress('recorder', 0, {seed, distance:80});
        const event = s.save.world.distress.active;
        assert.equal(s.encounterPortraitForSpeaker(event.caller, event.id).faction, 'independents');
        assert.ok(s.chooseDistress('inspect').ok);
        const {progress, createdAt} = s.save.world.distress.active;
        const price = liveBid(s.save.world, progress.port, 'medicine');
        s = reload(s);
        s.save.world.time += 60;
        const wreck = Object.values(s.save.world.combatWrecks)[0];
        if (seed === 1) {
            s.getTargetRef = () => ({...s.wreckNodes[0], kind:'wreck'});
            s.scanTarget();
            tick(s);
            assert.equal(s.save.world.distress.active, null);
        } else {
            s.save.player.position = [...wreck.position];
            assert.ok(recoverWreckEntry(s,wreck.id,wreck.contents[0].id).ok);
            assert.ok(s.ships[0].hostile);
            s = reload(s);
            assert.equal(s.ships.length, 2);
            advanceGroups(s);
            assert.equal(s.save.world.distress.history[0].outcome, 'fought-off');
        }
        s = reload(s);
        const quote = knownMarketQuotes(s.save,'medicine').find(q=>q.locationId===progress.port);
        assert.equal(quote.price, price);
        assert.equal(quote.seenAt, createdAt);
        assert.ok(quote.ageSeconds >= 60);
        assert.match(distressJournal(s.save)[0].text, new RegExp(price+' cr'));
    }
});

test('a Redwake sighting pins the ace interceptor before pursuit and preserves legacy marks', () => {
    let s = flight();
    s.save.player.systemId = 'redwake';
    s.save.player.position = [-30000,200,-30000];
    s.debugStartDistress('sighting',1,{seed:3});
    const event = s.save.world.distress.active;
    const terms = routeTerms(event,s.save);
    assert.equal(terms.hullId,'lancer');
    assert.equal(terms.pilot.tier,'ace');
    const legacy = structuredClone(event);
    delete legacy.progress.hullId;
    const old = routeTerms(legacy,s.save);
    assert.equal(old.hullId,'demon');
    assert.equal(old.targetName,terms.targetName);
    assert.ok(old.reward<terms.reward);
    s.save.player.guildRank.bounty = 3;
    s = reload(s);
    assert.deepEqual(routeTerms(s.save.world.distress.active,s.save),terms);
    assert.ok(s.chooseDistress('chase').ok);
    s = reload(s);
    advanceGroups(s);
    const mark = s.ships.find(ship=>ship.distressActor==='mark');
    assert.deepEqual(mark.pilot,terms.pilot);
    assert.equal(mark.name,terms.targetName);
    assert.equal(mark.bountyValue,terms.reward);
    assert.equal(mark.hullId,terms.hullId);
    assert.equal(mark.combatFit.fitId,'lancer-pirate');
    assert.equal(s.ships.filter(ship=>ship.hullId==='lancer').length,1);
});

test('a sighting pins the pilot, reward and undisclosed wing through reload, kill and capture', () => {
    for (const setup of [0,1]) {
        let s = flight();
        s.debugStartDistress('sighting', setup, {seed:73});
        const event = s.save.world.distress.active;
        const warrant = routeTerms(event, s.save);
        assert.ok(distressDialogue(event.id, s.save).nodes.main.text.includes(warrantFormation(warrant)));
        assert.equal(s.ships.length, 0);
        assert.ok(s.chooseDistress('chase').ok);
        assert.ok(!s.ships.some(h=>h.role==='bounty'));
        advanceGroups(s);
        s.ships.find(h=>h.role==='bounty').hull = 59;
        s.save.player.guildRank.bounty = 3;
        s = reload(s);
        const mark = s.ships.find(ship=>ship.role==='bounty');
        assert.equal(s.ships.length, 4);
        assert.equal(mark.hull, 59);
        assert.equal(mark.hullId, warrant.hullId);
        assert.equal(mark.name, warrant.targetName);
        assert.deepEqual(mark.pilot, warrant.pilot);
        assert.equal(mark.bountyValue, warrant.reward);
        const before = s.save.player.credits;
        if (setup) {
            const pod=s.ejectPilot(mark);
            assert.equal(s.save.player.credits,before+warrant.reward);
            s.updatePickups(1);
            s.collectPickup(pod);
            s.collectPickup(pod);
        } else {
            s.addCareerWreck = () => {};
            s.kickCamera = () => {};
            s.destroyShip(mark, 'player');
        }
        const paid = before + Math.round(warrant.reward * (setup ? 1.2 : 1));
        assert.equal(s.save.player.credits, paid);
        s = reload(s);
        assert.equal(s.save.world.distress.active, null);
        assert.equal(s.save.world.distress.history[0].outcome, 'claimed');
        assert.equal(s.ships.length, 0);
        assert.equal(s.save.player.credits, paid);
    }
});

test('a trap sends just the decoy and a crossing wingman at every tier', () => {
    for (const tier of [1,2,3]) {
        const s=flight();
        s.careerRegionAt=()=>({danger:[0,.2,.55,.8][tier]});
        s.debugStartDistress('trap',0);
        s.chooseDistress('fight');
        const live=()=>s.ships.filter(h=>h.hostile&&!h.surrendered);
        const group=live();
        assert.equal(group.length,2);
        assert.equal(group.filter(h=>h.attackRole==='flank').length,1);
        assert.equal(new Set(group.map(h=>h.jumpArrivalAt)).size,1);
        for (const h of group) {
            const d=Math.hypot(...h.position.map((v,k)=>v-s.save.player.position[k]));
            assert.ok(d>=1500&&d<=2000);
            assert.ok(h.careerJump);
            assert.equal(h.targetId,'player');
            assert.deepEqual(h.lastResolvedPlayer,s.save.player.position);
            assert.equal(h.search,undefined);
            h.surrendered=true;
        }
        tick(s);
        assert.equal(s.save.world.distress.history[0].outcome,'fought-off');
    }
});

test('legacy skirmish rosters survive reloads and standing changes just once', () => {
    for(const tier of [1,2,3]){
        let s=flight();
        s.careerRegionAt=()=>({danger:[0,.2,.55,.8][tier]});
        s.debugStartDistress('skirmish',0,{phase:'signal'});
        const call=s.save.world.distress.active;
        call.force={drawVersion:5,tier,pirates:0,concord:0,work:0};
        s.discoverDistress(call,s.save.world.time);
        assert.ok(s.chooseDistress('concord').ok);
        const total=[0,4,6,9][tier], standing=s.save.player.reputation.concord;
        for(let i=0;i<3;i++){
            const active=s.save.world.distress.active;
            if(active.force.pirates===(tier===3?3:2) && active.force.concord===active.force.pirates)break;
            for (const h of s.ships) h.surrendered=true;
            tick(s);
            s.save.world.time+=5;
            tick(s);
            tick(s);
            s=reload(s);
        }
        const actors=s.save.world.distress.active.actors;
        assert.equal(actors.filter(a=>a.faction==='pirates').length,total);
        assert.equal(actors.filter(a=>a.faction==='concord').length,total-1);
        assert.equal(s.save.player.reputation.concord,standing);
        assert.equal(new Set(actors.map(a=>a.key)).size,2*total-1);
    }
});

test('interrupted work keeps the payment and remaining groups pending across a reload', () => {
    for (const [variant,action] of [['power','transfer'],['disabled','parts'],['disabled','drone'],['disabled','crew']]) {
        let s=flight();
        s.debugStartDistress(variant,0,{seed:18,energy:100,parts:2});
        const credits=s.save.player.credits;
        assert.ok(s.chooseDistress(action).ok);
        assert.equal(s.chooseDistress(action).ok,false);
        const caller=s.ships[0];
        if(action==='drone'||action==='crew') caller.hull=caller.maxHull;
        tick(s);
        assert.equal(s.save.player.credits,credits);
        s.save.world.time+=4;
        tick(s);
        assert.equal(s.ships.filter(h=>h.hostile).length,2);
        s=reload(s);
        assert.equal(s.ships.filter(h=>h.hostile).length,2);
        advanceGroups(s);
        for(let i=0;i<25;i++)tick(s);
        assert.equal(s.save.player.credits,credits+(variant==='power'?800:1200));
        assert.equal(s.save.world.distress.active,null);
    }
});
