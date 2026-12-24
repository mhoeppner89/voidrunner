import { SHIP_COLLIDERS, segmentShipColliderHit } from '../shipCollision.js';

// Beams, projectiles and lock checks use the same hull scale and terrain
// ordering. Terrain wins ties, so cover at the point of impact still counts.
export function traceMatchShot(from, to, shooter, actors, { terrainHit, canHit, padding = 0, skipId } = {}) {
    const terrain = terrainHit?.(from, to);
    let nearest = terrain?.t ?? Infinity;
    let actorHit;
    const minX = from.x < to.x ? from.x : to.x, maxX = from.x > to.x ? from.x : to.x;
    const minY = from.y < to.y ? from.y : to.y, maxY = from.y > to.y ? from.y : to.y;
    const minZ = from.z < to.z ? from.z : to.z, maxZ = from.z > to.z ? from.z : to.z;

    for (let i = 0; i < actors.length; i++) {
        const actor = actors[i];
        if (actor.id === shooter.id || actor.id === skipId || actor.hull <= 0 || (canHit && !canHit(shooter, actor))) continue;
        const scale = actor.scale ?? 1;
        const reach = (SHIP_COLLIDERS[actor.variant] ?? SHIP_COLLIDERS.kestrel).contactRadius * scale + padding + 1e-4;
        const p = actor.position;
        if (p[0] < minX - reach || p[0] > maxX + reach || p[1] < minY - reach || p[1] > maxY + reach || p[2] < minZ - reach || p[2] > maxZ + reach) continue;
        const t = segmentShipColliderHit(from, to, p, actor.rotation, actor.variant, scale, padding);
        if (t !== undefined && t < nearest) {
            nearest = t;
            actorHit = actor;
        }
    }

    return actorHit ? { t: nearest, actor: actorHit } : terrain;
}
