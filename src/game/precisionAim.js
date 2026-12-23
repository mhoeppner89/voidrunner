import { Quaternion, Vector3 } from '../../vendor/three.module.min.js';
import { relativeIntercept } from './weaponFlight.js';
import { capitalMountPosition } from './capitalHulls.js';

// Shape the pilot's two steering axes once per input sample. Never rotate
// the ship here: local prediction and the host integrate the same commands.
export class PrecisionAim {
    origin = new Vector3();
    point = new Vector3();
    lead = new Vector3();
    motion = new Vector3();
    inverse = new Quaternion();
    mount = new Float64Array(3);

    update(session, actions, dt) {
        const p = session.save.player;
        const previous = this.tracking;
        this.tracking = this.projectileTarget = undefined;
        if (!actions.touchAim || session.save.settings.aimAssist !== 'enhanced' ||
            p.mode !== 'combat' || p.raceReturn || !p.currentTargetId || session.combatSightBlocked() ||
            !session.renderer.shipMeshes?.get(p.currentTargetId)?.visible) return;

        let ship;
        for (const candidate of session.ships) {
            if (candidate.id === p.currentTargetId) { ship = candidate; break; }
        }
        if (!ship?.hostile || ship.hull <= 0 || ship.surrendered || ship.derelict ||
            ship.poweredDown || ship.jumpPursuit) return;
        const gun = session.aimGun(true);
        if (!gun) return;
        const origin = this.origin.fromArray(p.position);
        const part = session.capitalSubtarget;
        const mounted = part?.id === ship.id && Number.isInteger(part.index);
        const position = mounted ? capitalMountPosition(ship, part.index, this.point).toArray(this.mount) : ship.position;
        const point = this.point.fromArray(position);
        const lead = this.lead;
        if (gun.kind === 'beam') {
            lead.subVectors(point, origin);
            if (lead.lengthSq() > gun.range ** 2) return;
        } else {
            const time = relativeIntercept(origin, position, p.velocity, ship.velocity, gun.speed, lead);
            if (!Number.isFinite(time) || time > gun.life) return;
        }
        lead.applyQuaternion(this.inverse.fromArray(p.rotation).invert());
        const distance = lead.length();
        // Fade out over the inner eight degrees of the forward view.
        if (distance < .001 || -lead.z < .99 * distance || session.lineBlocked(origin, point, ship.id)) return;
        const {yaw, pitch} = actions;
        const strength = Math.hypot(yaw, pitch);
        if (strength >= .75 || yaw * lead.x + pitch * lead.y < 0) return;
        if (gun.kind !== 'beam' && (!ship.matchPilot || ship.matchBot)) this.projectileTarget = ship.id;
        if (!strength) return;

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
        const follow = motion.x * yaw + motion.y * pitch > 0
            ? Math.min(rate, Math.min(.2, strength) / Math.hypot(motion.x, motion.y)) : 0;
        actions.yaw = x + (motion.x * follow * .82 - x * .38) * weight;
        actions.pitch = y + (motion.y * follow * .82 - y * .38) * weight;
    }
}
