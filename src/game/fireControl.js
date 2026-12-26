import { Vector3 } from '../../vendor/three.module.min.js';
import { relativeIntercept } from './weaponFlight.js';

// One velocity history per equipped pilot, independent of render and trigger
// cadence. Keep it out of saves, wire snapshots and the target's own AI.
class FireControlTrack {
    previous = new Vector3();
    velocity = new Vector3();
    acceleration = new Vector3();
    axis = new Vector3();
    lastAxis = new Vector3();
    tangent = new Vector3();
    offset = new Vector3();
    point = new Float64Array(3);

    observe(target, tier, now) {
        const dt = now - this.time;
        const v = this.velocity.fromArray(target.velocity);
        if (target !== this.target || tier !== this.tier || dt < 0 || dt > .25 ||
            v.distanceToSquared(this.previous) > (400 * dt + 4) ** 2) {
            this.target = target;
            this.tier = tier;
            this.ready = false;
            this.turnTime = this.turnRate = this.trend = this.unsteady = 0;
            this.time = now;
            this.previous.copy(v);
            return;
        }
        // Three fixed steps also damps quantisation of network velocities.
        if (dt < .05 - 1e-8) return;
        const speed = v.length(), oldSpeed = this.previous.length();
        this.acceleration.subVectors(v, this.previous).multiplyScalar(1 / dt);
        this.ready = this.acceleration.lengthSq() > .01;
        if (tier >= 2) {
            const axis = this.axis.crossVectors(this.previous, v);
            const rate = Math.min(speed, oldSpeed) < 8 ? 0 :
                Math.atan2(axis.length(), this.previous.dot(v)) / dt;
            axis.normalize();
            const turning = rate > .04 && rate < 3;
            const consistent = turning && this.turnTime > 0 && axis.dot(this.lastAxis) > .94;
            if (tier === 3) {
                // A changing turn rate is useful only while the turn stays
                // coherent. A jink cancels extrapolation until it settles.
                const slope = Math.max(-2, Math.min(2, (rate - this.turnRate) / dt));
                this.trend = consistent ? this.trend + (slope - this.trend) * Math.min(1, dt / .16) : 0;
                this.unsteady = this.turnTime > 0 && !consistent ? .24 : Math.max(0, this.unsteady - dt);
            }
            this.turnTime = turning ? (consistent ? this.turnTime : 0) + dt : 0;
            this.turnRate = rate;
            this.lastAxis.copy(axis);
            this.tangent.crossVectors(axis, v);
            this.speedRate = (speed - oldSpeed) / dt;
        }
        this.previous.copy(v);
        this.time = now;
    }

    // Displacement beyond straight-line flight. Never inspect future inputs.
    displacement(time) {
        const t = Math.min(time, 1.25);
        if (this.turnTime < .14) {
            // Short acceleration forecast, then coast at the estimated speed.
            const burn = Math.min(t, .55);
            return this.offset.copy(this.acceleration).multiplyScalar(burn * (t - burn / 2));
        }
        // Integrate the circular arc in the measured plane of motion. A
        // linear change in turn rate contributes slope*t/3 to the mean
        // curvature of the displacement. Limit it to half the measured rate.
        const rate = this.turnRate;
        const omega = rate + Math.max(-rate / 2, Math.min(rate / 2, this.trend * (t / 3 + .025)));
        const angle = omega * t, sin = Math.sin(angle), cos = Math.cos(angle);
        const scale = this.speedRate / this.previous.length();
        const forward = sin / omega - t + scale * (angle * sin + cos - 1) / (omega * omega);
        const lateral = (1 - cos) / omega + scale * (sin - angle * cos) / (omega * omega);
        return this.offset.copy(this.previous).multiplyScalar(forward).addScaledVector(this.tangent, lateral);
    }
}

export function observeFireControl(pilot, target, tier, now) {
    if (!tier || !target?.velocity || target.hull <= 0 || target.surrendered || target.derelict ||
        target.jumpPursuit || target.playerLockOccludedUntil !== undefined) {
        if (pilot.fireControlTrack) pilot.fireControlTrack.target = undefined;
        return;
    }
    (pilot.fireControlTrack ??= new FireControlTrack()).observe(target, tier, now);
}

// Correct the lead and time together. The bounded iteration uses the same
// inherited firing velocity and target point as the ordinary ballistic sight.
export function gunIntercept(track, target, origin, point, velocity, speed, out) {
    let time = relativeIntercept(origin, point, velocity, target.velocity, speed, out);
    if (!track?.ready || track.target !== target || time > 3 || track.unsteady > 0) return time;
    for (let i = 0; i < 4; i++) {
        const delta = track.displacement(time);
        track.point[0] = point[0] + delta.x;
        track.point[1] = point[1] + delta.y;
        track.point[2] = point[2] + delta.z;
        const next = relativeIntercept(origin, track.point, velocity, target.velocity, speed, out);
        if (next > 3 || Math.abs(next - time) < .0001) return next;
        time = next;
    }
    return time;
}
