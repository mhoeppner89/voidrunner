// An empty hull after its pilot has punched out: how it drifts, when its
// lamps still catch and how long the cabin air lasts. The flight step owns the
// motion. The lamp and vent clocks are pure functions of the hull's saved age,
// so a reload or a streamed model continues the same failure.
import {Vector3, Quaternion} from 'three';
import {hashString} from './random.js';

const DRAG = .5;          // share of drift shed per second
const CRAWL = .8;         // venting never lets a moving hull stop completely
const RETIRE_AGE = 600, RETIRE_RANGE = 3000, SIGHT = 1800;
export const EMBER_SECONDS = 16, AIR_SECONDS = 260;

const position = new Vector3(), velocity = new Vector3(), ahead = new Vector3(), tumble = new Vector3(),
    axis = new Vector3(), nose = new Vector3(), turn = new Quaternion(), delta = new Quaternion();

const fraction = (n, seed) => {
    const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return x - Math.floor(x);
};
export const derelictSeed = id => hashString(String(id)) % 9973 / 9973;

export function driftHull(session, ship, dt) {
    position.fromArray(ship.position);
    velocity.fromArray(ship.velocity);
    const speed = velocity.length();
    if (speed > 1e-6) {
        const kept = Math.max(speed * Math.exp(-DRAG * dt), Math.min(speed, CRAWL));
        velocity.multiplyScalar(kept / speed);
        // Without a pilot nothing steers round a rock. Look a short way ahead
        // four times a second and glance off instead of sinking into it.
        ship.driftCheck = (ship.driftCheck ?? 0) - dt;
        if (ship.driftCheck <= 0) {
            ship.driftCheck = .25;
            const half = session.npcHullExtents(ship);
            ahead.copy(velocity).multiplyScalar(.3 + Math.max(half[0], half[1], half[2]) / kept).add(position);
            if (session.lineBlocked?.(position, ahead, ship.id)) velocity.multiplyScalar(-.12);
        }
        position.addScaledVector(velocity, dt);
        position.toArray(ship.position);
        velocity.toArray(ship.velocity);
    }
    // The last turn bleeds into a slow tumble of two to five degrees a second.
    const seed = derelictSeed(ship.id), rate = .035 + .05 * fraction(1, seed);
    tumble.set(fraction(2, seed) - .5, (fraction(3, seed) - .5) * .7, fraction(4, seed) - .5);
    if (tumble.lengthSq() < 1e-4) tumble.z = 1;
    tumble.setLength(rate);
    const spin = ship.flightAngularVelocity ??= tumble.clone();
    spin.lerp(tumble, 1 - Math.exp(-.45 * dt));
    const angle = spin.length();
    if (angle > 1e-6) {
        turn.fromArray(ship.rotation).multiply(delta.setFromAxisAngle(axis.copy(spin).divideScalar(angle), angle * dt)).normalize();
        turn.toArray(ship.rotation);
    }
}

// True while the pilot could be looking straight at this point.
export function inPilotView(session, point, range = SIGHT) {
    const player = session.save.player;
    if (player.dockedAt || !(player.hull > 0)) return false;
    (point.isVector3 ? ahead.copy(point) : ahead.fromArray(point)).sub(axis.fromArray(player.position));
    const distance = ahead.length();
    if (distance > range) return false;
    if (distance < 40) return true;
    nose.set(0, 0, -1).applyQuaternion(turn.fromArray(player.rotation));
    return ahead.dot(nose) > distance * .35;
}

// Ten minutes or three kilometres, as before, but never while being watched.
export function hullExpired(session, ship) {
    const player = session.save.player, a = ship.position, b = player.position;
    if ((a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2 > RETIRE_RANGE**2) return true;
    return ship.derelictAge >= RETIRE_AGE && player.currentTargetId !== ship.id && !inPilotView(session, a);
}

// Spilled freight outlives its timer while the pilot is looking at it. Jobs
// and side stories run their own clocks. A crowded field still clears.
export function cargoWatched(session, pickup) {
    if (!['jettison', 'combat', 'mining'].includes(pickup.source) || pickup.caseKind || pickup.distressEventId
        || session.pickups.length > 48) return false;
    return inPilotView(session, session.pickupStore.getPos(pickup.slot, position), 700);
}

// Lamp power from 0 to 1. The reserve cell catches for a second or so, drops
// out, and tries less often as it drains.
export function derelictLamp(age, seed) {
    if (!(age >= 0)) return 0;
    const period = 2.4 + seed * 1.6, n = Math.floor(age / period), t = age - n * period;
    if (fraction(n, seed) > .08 + .6 * Math.exp(-age / 140)) return 0;
    const lit = .45 + 1.15 * fraction(n + .5, seed);
    if (t >= lit) return 0;
    const strike = t < .3 ? (Math.floor(t / .075) % 2 ? .15 : 1) : 1;
    return strike * Math.min(1, (lit - t) / .18) * (.35 + .65 * Math.exp(-age / 220));
}

// Cabin air leaves in long, uneven breaths and is gone after four minutes.
export function derelictVent(age, seed) {
    if (!(age >= 0) || age >= AIR_SECONDS) return 0;
    const breath = Math.sin(age * .83 + seed * 6.28) + .45 * Math.sin(age * 2.17 + seed * 17);
    return Math.max(0, Math.min(1, (breath + .1) * 1.6)) * Math.exp(-age / 110);
}
