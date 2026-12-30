import { Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { gunIntercept } from './fireControl.js';
import { TRACKING_LIMITS } from './equipmentCatalog.js';
import { capitalMountPosition } from './capitalHulls.js';

// Shape the pilot's two steering axes once per input sample. Never rotate
// the ship here: local prediction and the host integrate the same commands.
export class PrecisionAim {
    origin = new Vector3();
    point = new Vector3();
    lead = new Vector3();
    motion = new Vector3();
    direct = new Vector3();
    inverse = new Quaternion();
    mount = new Float64Array(3);

    update(session, actions, dt) {
        const p = session.save.player;
        const previous = this.tracking, held = this.following;
        this.tracking = this.projectileTarget = this.following = undefined;
        const touch = actions.touchAim && session.save.settings.aimAssist === 'enhanced';
        const tracking = session.save.settings.targetTracking;
        if ((!touch && !tracking) ||
            p.mode !== 'combat' || p.raceReturn || !p.currentTargetId || session.combatSightBlocked() ||
            !session.renderer.shipMeshes?.get(p.currentTargetId)?.visible) return;

        let ship;
        for (const candidate of session.ships) {
            if (candidate.id === p.currentTargetId) { ship = candidate; break; }
        }
        if (!ship?.hostile || ship.hull <= 0 || ship.surrendered || ship.derelict ||
            ship.poweredDown || ship.jumpPursuit || ship.playerLockOccludedUntil!==undefined) return;
        const gun = session.aimGun(true);
        if (!gun && !tracking) return;
        const origin = this.origin.fromArray(p.position);
        const part = session.capitalSubtarget;
        const mounted = part?.id === ship.id && Number.isInteger(part.index);
        const position = mounted ? capitalMountPosition(ship, part.index, this.point).toArray(this.mount) : ship.position;
        const point = this.point.fromArray(position);
        const lead = this.lead;
        this.inverse.fromArray(p.rotation).invert();
        const direct = this.direct.subVectors(point, origin).applyQuaternion(this.inverse);
        const distanceSq = direct.lengthSq();
        if (distanceSq < 1e-6) return;
        let reachable = false;
        if (gun && gun.kind !== 'beam') {
            const time = gunIntercept(session.fireControlTrack, ship, origin, position, p.velocity, gun.speed, lead);
            reachable = Number.isFinite(time) && time <= gun.life;
        } else if (gun) reachable = distanceSq <= gun.range ** 2;
        // Approach on the hull until a selected gun has a valid intercept.
        if (reachable && gun.kind !== 'beam') lead.applyQuaternion(this.inverse);
        else lead.copy(direct);
        const distance = lead.length();
        if (distance < .001) return;
        const {yaw, pitch} = actions;
        const strength = Math.hypot(yaw, pitch);
        const away = yaw * lead.x + pitch * lead.y < 0;
        const precision = touch && reachable && -lead.z >= .99 * distance && strength < .75 && !away;
        let follow = false;
        if (tracking) {
            // Deliberate input hands control straight back to the pilot. Briefly
            // inhibit re-acquisition between key presses or thumb corrections.
            this.releaseTime = Math.max(0, (this.releaseTime ?? 0) - dt);
            if (strength >= .18 || (away && strength > .04)) this.releaseTime = .25;
            if (!this.releaseTime) {
                const limit = session.playerStats().trackingCone ?? TRACKING_LIMITS[0].trackingCone;
                const angle = held === ship ? limit : TRACKING_LIMITS[0].trackingCone;
                follow = -direct.z >= Math.cos(angle * Math.PI / 180) * Math.sqrt(distanceSq);
            }
        }
        if ((!precision && !follow) || session.lineBlocked(origin, point, ship.id)) return;
        if (follow) {
            this.following = ship;
            this.steer(session, actions, distance, strength);
        }
        if (!precision) return;
        if (gun.kind !== 'beam' && (!ship.matchPilot || ship.matchBot)) this.projectileTarget = ship.id;
        if (follow || !strength) return;

        const error = Math.hypot(lead.x, lead.y) / distance;
        const t = Math.max(0, 1 - error / .142);
        const weight = t * t * (3 - 2 * t) * Math.min(1, (.75 - strength) / .3);
        let x = yaw, y = pitch;
        // Only smooth small, continuous corrections during a burst.
        if (actions.fire) {
            if (previous === ship.id && this.part === part?.index && dt > 0 && dt < .1 &&
                Math.hypot(yaw - this.x, pitch - this.y) < .18 && yaw * this.x + pitch * this.y > 0) {
                const blend = Math.exp(-dt / .035) * weight;
                x += (this.x - x) * blend;
                y += (this.y - y) * blend;
            }
            this.tracking = ship.id;
            this.part = part?.index;
            this.x = x;
            this.y = y;
        }
        // Ease the thumb input by up to 38%. Add back transverse motion
        // only in the pilot's direction, capped at 16.4% of full deflection.
        const motion = this.motion.fromArray(ship.velocity).sub(this.point.fromArray(p.velocity)).applyQuaternion(this.inverse);
        const stats = session.playerStats();
        const rate = stats.angularDamping * (session.save.settings.flightAssist ? 1 : .38)
            / (stats.angularAcceleration * (session.afterburning ? 2 : 1) * distance);
        const compensation = motion.x * yaw + motion.y * pitch > 0
            ? Math.min(rate, Math.min(.2, strength) / Math.hypot(motion.x, motion.y)) : 0;
        actions.yaw = x + (motion.x * compensation * .82 - x * .38) * weight;
        actions.pitch = y + (motion.y * compensation * .82 - y * .38) * weight;
    }

    // A damped steering command in ship coordinates. Aim at the moving lead,
    // rate-match its transverse motion and brake existing spin before overshoot.
    // The flight integrator still applies thrust limits, mass, boost and drift.
    steer(session, actions, distance, strength) {
        const p = session.save.player, stats = session.playerStats();
        const {x,y,z} = this.lead;
        const v = this.motion.fromArray(this.following.velocity).sub(this.point.fromArray(p.velocity)).applyQuaternion(this.inverse);
        const spin = p.angularVelocity;
        const damping = stats.angularDamping * (session.save.settings.flightAssist ? 1 : .38);
        const acceleration = stats.angularAcceleration * (session.afterburning ? 2 : 1);
        const lateral = Math.hypot(x, y);
        const gain = lateral > 1e-6 ? 12 * Math.atan2(lateral, -z) / lateral : 0;
        const rate = 7 / (distance * distance);
        const yaw = gain * x + rate * (x * v.z - z * v.x) + (7 - damping) * spin[1];
        const pitch = gain * y + rate * (y * v.z - z * v.y) - (7 - damping) * spin[0];
        const cap = (stats.trackingAuthority ?? TRACKING_LIMITS[0].trackingAuthority) / 100;
        const weight = (1 - strength / .18) * Math.min(1 / acceleration, cap / Math.max(1e-6, Math.hypot(yaw, pitch)));
        actions.yaw += yaw * weight;
        actions.pitch += pitch * weight;
    }
}
