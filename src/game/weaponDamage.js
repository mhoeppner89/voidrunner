// One damage calculation for all actors. Hull multipliers never amplify shield damage.
// `target` is the struck actor; only corvette/capital hulls (capitalClass)
// receive a weapon's capitalShieldBypass.
export const shieldBypassFor = (weapon = {}, target) => Math.max(weapon.shieldBypass ?? 0, target?.capitalClass ? weapon.capitalShieldBypass ?? 0 : 0);
export function weaponDamage(shield, amount, weapon = {}, target) {
    const damage = Math.max(0, Number(amount) || 0);
    const bypass = damage * Math.max(0, Math.min(1, shieldBypassFor(weapon, target)));
    const shieldMultiplier = Math.max(0.01, weapon.shieldMul ?? 1);
    const absorbed = Math.min(Math.max(0, shield), (damage - bypass) * shieldMultiplier);
    const hull = (bypass + Math.max(0, damage - bypass - absorbed / shieldMultiplier)) * (weapon.hullMul ?? 1);
    return { shield: absorbed, hull };
}
export function snareDrive(actor, weapon, time) {
    if (!(weapon.snareSeconds > 0)) return false;
    actor.snaredUntil = time + weapon.snareSeconds;
    return true;
}

// Keep the fitted stats intact. A refit or a permanent drive hit provides
// a new base even if the snare is still running.
const reducedDrives = new WeakMap();
export function driveStats(actor, stats, time) {
    if (!(time < actor.snaredUntil)) return stats;
    let reduced = reducedDrives.get(stats);
    if (!reduced) {
        reduced = {...stats, maxSpeed:stats.maxSpeed * .5, afterburnSpeed:stats.afterburnSpeed * .5};
        reducedDrives.set(stats, reduced);
    }
    return reduced;
}

// Capitals use their current, subsystem-limited speed directly.
export const capitalSpeed = (ship, time) => time < ship.snaredUntil ? ship.speed * .5 : ship.speed;

export function disruptWeapons(actor, weapon, time, shieldBeforeHit = actor.shield) {
    if (weapon.id !== 'ion' || !weapon.jamSeconds || shieldBeforeHit > 0 || time < (actor.disruptionRecoveryUntil ?? 0)) return false;
    actor.disruptedUntil = time + weapon.jamSeconds;
    actor.disruptionRecoveryUntil = actor.disruptedUntil + 1;
    return true;
}

// Twice the interval and energy per shot: half DPS, unchanged sustained drain.
export const disruptionFactor = (actor, time) => time < (actor.disruptedUntil ?? 0) ? 2 : 1;
