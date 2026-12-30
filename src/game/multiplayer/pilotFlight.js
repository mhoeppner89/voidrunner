import { Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { integrateFlightTurn, integrateFlightVelocity, vectorCorrection } from '../flightDynamics.js';

const orientation = new Quaternion();
const angularVelocity = new Vector3();
const velocity = new Vector3();
const forward = new Vector3();

// Drift already sends coast as zero thrust with flight assist released.
// Both host movement and receivers must agree on when the drive is off.
export function driftCoasting(actor, input) {
    return input?.flightAssist === false && actor.throttle === 0 && !actor.afterburning;
}

// The host and client prediction both call this once per fixed simulation step.
// The caller supplies resolved ship stats and sanitized controls. All persistent
// state lives on the actor, including the four pose arrays used by the renderer.
export function stepPilotFlight(actor, stats, input, dt, allowCoast = false) {
    const throttle = input.throttleSet ?? actor.throttle;
    actor.throttle = Math.max(0, Math.min(1, throttle + (input.throttleDelta ?? 0) * dt));
    actor.afterburning = Boolean(input.afterburner);
    const assisted = input.flightAssist ?? true;

    orientation.fromArray(actor.rotation);
    angularVelocity.fromArray(actor.angularVelocity);
    integrateFlightTurn(orientation, angularVelocity, input.pitch ?? 0, -(input.yaw ?? 0), -(input.roll ?? 0),
        stats.angularAcceleration, stats.angularDamping, assisted, actor.afterburning, dt);
    orientation.toArray(actor.rotation);
    angularVelocity.toArray(actor.angularVelocity);

    velocity.fromArray(actor.velocity);
    forward.set(0, 0, -1).applyQuaternion(orientation).normalize();
    // Even an empty capacitor permits a boosted turn. Extra speed needs power
    // and the ship must already be travelling at 90% of its cruise speed.
    const canBoostSpeed = actor.afterburning && actor.energy > 0 && velocity.length() >= 0.9 * stats.maxSpeed;
    const ceiling = canBoostSpeed ? stats.afterburnSpeed : stats.maxSpeed;
    const correction=vectorCorrection(stats,velocity,forward,assisted,actor.afterburning,actor.energy);
    if (!(allowCoast && driftCoasting(actor, input))) integrateFlightVelocity(velocity, forward, actor.throttle * ceiling, ceiling, stats.acceleration,
        assisted, actor.afterburning, actor.throttle, dt, (stats.lateralMultiplier ?? 1)*(1+correction));
    velocity.toArray(actor.velocity);
    actor.position[0] += velocity.x * dt;
    actor.position[1] += velocity.y * dt;
    actor.position[2] += velocity.z * dt;

    if (actor.afterburning) actor.energy = Math.max(0, actor.energy - dt * ((stats.burnEnergy ?? 0)+8*correction));
}
