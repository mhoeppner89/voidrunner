import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {career} from '../helpers/crew.mjs';
import {scenes,createCombatStart,isolateCombat,stageCombat} from '../../src/game/combatScenes.js';
import {lessonOpponent} from '../../src/game/combatTargeting.js';
import {advanceFieldRoadmap} from '../../src/game/fieldRoadmap.js';
import {lookInPost} from '../../src/game/standoffTactics.js';
import {weaponForOutfit,weaponRange} from '../../src/game/weapons.js';
import {relativeIntercept} from '../../src/game/weaponFlight.js';
import {seededRandom} from '../../src/game/random.js';

const dt = 1 / 60, nose = new Vector3(0,0,-1), clamp = v => Math.max(-1,Math.min(1,v));
// Torn openings in the survey carrier with solid plating behind the pilot.
const DECK = {at: [-150368.7,22165.5,140865.5], out: [-.282,.959,-.043]};
const GALLERY = {at: [-150225.4,22303.1,140868.4], out: [-.972,.186,-.142]};

function patrol(seed, spot) {
    const random = Math.random;
    Math.random = seededRandom(seed);
    const start = createCombatStart(scenes.find(d => d.id === 'redwake'),seed);
    start.save.settings.easyMode = false;
    const s = career(start.save);
    isolateCombat(s,start);
    stageCombat(s,start);
    const p = s.save.player;
    Object.assign(p,{position: [...spot.at],velocity: [0,0,0],throttle: 0});
    new Quaternion().setFromUnitVectors(nose,new Vector3(...spot.out).normalize()).toArray(p.rotation);
    return {s,p,at: new Vector3(...spot.at),restore: () => { Math.random = random; }};
}
function step(s, actions = {throttleSet: 0}) {
    if (s.fieldRoadmap && !s.fieldRoadmap.ready) advanceFieldRoadmap(s,Infinity,16);
    s.updateSimulation(dt,actions);
}
// The alarm goes off a few seconds into the flyby.
function alarm(s) {
    for (let i = 0; i < 60 * 15 && !s.tutorialFleet?.guards?.length; i++) {
        if (i === 60 * 8) s.tutorialFleet.fired = true;
        step(s);
    }
    const guards = s.tutorialFleet.guards;
    assert.ok(guards.length,'the survey patrol attacks');
    // The capitals have their own tactics and tests.
    for (const ship of guards) if (ship.capitalClass) ship.hull = -1;
    return guards.filter(ship => !ship.capitalClass);
}

// A parked Hestia that shoots whatever crosses the opening.
function camp(seed, spot, seconds) {
    const {s,p,at,restore} = patrol(seed,spot);
    try {
        const guards = alarm(s), stats = s.playerStats();
        const gun = p.outfitting.loadouts[p.shipId].guns.filter(Boolean).map(weaponForOutfit)[0], range = weaponRange(gun);
        const r = {fired: new Set(),blind: 0,standoff: 0,lanes: new Set(),damage: 0,bumps: 0,near: 0,ticks: 0};
        const damage = s.damagePlayer.bind(s), fire = s.fireNpcGun.bind(s), bumped = new Map();
        s.damagePlayer = (amount,...rest) => {
            const before = p.hull + p.shield;
            damage(amount,...rest);
            r.damage += before - Math.max(0,p.hull) - p.shield;
            Object.assign(p,{hull: stats.hull,shield: stats.shield});
            s.deathTimer = 0;
        };
        s.fireNpcGun = (ship,...rest) => {
            const energy = ship.energy;
            fire(ship,...rest);
            if (!guards.includes(ship) || ship.energy >= energy || ship.targetId !== 'player') return;
            r.fired.add(ship.id);
            if (!s.shipTracksPlayer(ship)) r.blind++;
        };
        for (let i = 0; i < seconds * 60; i++) {
            let target, best = range;
            for (const ship of guards) {
                if (ship.hull <= 0) continue;
                const distance = at.distanceTo(new Vector3(...ship.position));
                r.ticks++;
                if (distance < 100) r.near++;
                if (ship.standoff) { r.standoff++; if (ship.standoff.index >= 0) r.lanes.add(ship.standoff.index); }
                if (ship.combatBumpAt === s.save.world.time && s.save.world.time - (bumped.get(ship) ?? -9) > .5) {
                    r.bumps++;
                    bumped.set(ship,s.save.world.time);
                }
                if (distance < best && !s.lineBlocked(at,new Vector3(...ship.position),ship.id)) { best = distance; target = ship; }
            }
            const rotation = new Quaternion(...p.rotation), forward = nose.clone().applyQuaternion(rotation);
            const goal = target ? new Vector3(...target.position).sub(at) : new Vector3(...spot.out);
            if (target) relativeIntercept(at,target.position,p.velocity,target.velocity,gun.speed,goal);
            goal.normalize();
            const fireNow = Boolean(target) && forward.angleTo(goal) < .07;
            if (target && p.currentTargetId !== target.id && s.canTargetShip(target)) s.selectTarget('ship',target.id,'auto');
            goal.applyQuaternion(rotation.invert());
            step(s,{throttleSet: 0,fire: fireNow,
                pitch: clamp((22 * Math.atan2(goal.y,Math.hypot(goal.x,goal.z)) - 5 * p.angularVelocity[0]) / stats.angularAcceleration),
                yaw: clamp((22 * Math.atan2(goal.x,-goal.z) + 5 * p.angularVelocity[1]) / stats.angularAcceleration)});
            p.position = at.toArray();
            p.velocity.fill(0);
        }
        return r;
    } finally { restore(); }
}

test('the survey patrol besieges a Hestia parked in the carrier from several lanes', () => {
    for (const seed of [718,1501]) {
        const r = camp(seed,DECK,75), minutes = r.ticks / 3600, label = JSON.stringify({seed,...r,fired: r.fired.size,lanes: r.lanes.size});
        assert.equal(r.fired.size,3,'every fighter finds a shot: ' + label);
        assert.ok(r.standoff > r.ticks * .3,'they work the opening: ' + label);
        assert.ok(r.lanes.size >= 4,'from changing lanes: ' + label);
        assert.ok(r.near < r.ticks * .1,'without queueing in the mouth: ' + label);
        assert.ok(r.bumps / minutes < 3,'and without grinding along the hull: ' + label);
        assert.ok(r.damage > 100,'the hiding place costs something: ' + label);
        assert.equal(r.blind,0,'nobody fires without a sensor track: ' + label);
    }
});

test('a searcher flies to a lane that sees the last known spot, never to the live position', () => {
    const {s,p,at,restore} = patrol(718,GALLERY);
    try {
        const [ship] = alarm(s);
        Object.assign(ship,{targetId: 'player',position: at.clone().add(new Vector3(300,-200,0)).toArray(),playerAwareness: 0});
        s.beginSearch(ship,at.toArray(),'hostile');
        // The pilot has long gone. The survey must not notice.
        p.position = at.clone().add(new Vector3(900,900,900)).toArray();
        let post;
        for (let i = 0; i < 60 && !post; i++) post = lookInPost(s,ship,s.save.world.time += dt);
        assert.ok(post,'a blocked last fix yields a lane');
        const lane = new Vector3(...post);
        assert.ok(!s.lineBlocked(lane,at,ship.id),'the lane sees the last known spot');
        assert.ok(lane.distanceTo(at) < 400,'close enough to make out a dark hull');
        // With the spot in view, the ordinary approach takes over.
        ship.position = [...post];
        s.save.world.time += .3;
        assert.equal(lookInPost(s,ship,s.save.world.time),undefined);
    } finally { restore(); }
});

test('a pilot who leaves the opening ends the standoff', () => {
    const {s,p,at,restore} = patrol(718,DECK);
    try {
        const guards = alarm(s);
        let ship;
        for (let i = 0; i < 60 * 60 && !ship; i++) {
            step(s);
            p.position = at.toArray();
            p.velocity.fill(0);
            Object.assign(p,{hull: s.playerStats().hull});
            ship = guards.find(h => h.hull > 0 && h.standoff && s.shipTracksPlayer(h));
        }
        assert.ok(ship,'a standoff develops');
        assert.ok(s.standoffSurvey.confined);
        // Break out into open water beside the attacker, moving.
        for (let i = 0; i < 60; i++) {
            p.position = new Vector3(...ship.position).add(new Vector3(0,120,0)).toArray();
            p.velocity = [0,60,0];
            step(s);
        }
        assert.equal(ship.standoff,undefined);
        assert.equal(s.standoffSurvey.confined,false);
    } finally { restore(); }
});

test('only an alerted veteran patrol loses the tutorial restraint', () => {
    assert.equal(lessonOpponent({tutorialEnemy: true,campaignCombat: true}),true);
    assert.equal(lessonOpponent({tutorialEnemy: true,tutorialPatrol: true}),true);
    assert.equal(lessonOpponent({tutorialEnemy: true,tutorialPatrol: true,campaignCombat: true}),false);
    assert.equal(lessonOpponent({hostile: true}),false);
});

test('a guard that sees the pilot is not held up by a hidden companion', () => {
    const {s,p,at,restore} = patrol(718,DECK);
    try {
        const guards = alarm(s), ship = guards[0], partner = s.ships.find(h => h.tutorialCompanion);
        assert.ok(partner);
        Object.assign(ship,{targetId: partner.id,standoff: undefined,playerAwareness: 1,playerTrackOccluded: false,combatThreatUntil: undefined,tutorialPursuit: undefined});
        partner.targetId = undefined;
        partner.dark = true;
        s.canSee = () => false;
        assert.ok(s.shipTracksPlayer(ship));
        const target = s.resolveShipTarget(ship);
        assert.equal(ship.targetId,'player');
        assert.ok(new Vector3(target.position.x,target.position.y,target.position.z).distanceTo(new Vector3(...p.position)) < 1);
        // Without a track of its own it gets nothing.
        Object.assign(ship,{targetId: partner.id,playerAwareness: 0});
        assert.equal(s.resolveShipTarget(ship),undefined);
    } finally { restore(); }
});
