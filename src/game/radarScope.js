import { ECHO_SECONDS, PULSE_COOLDOWN } from './sensors.js';

export const CRUISE_SCALE = 5000;
const COMBAT_SCALE = 2000, SWEEP_SCALE = 10000;

// The scope only sees returns already admitted to the pilot's HUD. Use the
// last HUD sample so a concealed attacker can never give itself away by zoom.
export function advanceScope(scope, now, remaining) {
    if (scope.time === undefined || now < scope.time) {
        scope.nearest = Infinity;
        scope.combatUntil = -Infinity;
        scope.from = scope.target = scope.range = CRUISE_SCALE;
        scope.started = now;
    }
    scope.time = now;
    // Keep the dogfight scale through a crossing pass or a brief occlusion.
    if (scope.nearest <= (scope.combatUntil > now ? 1400 : 1000))
        scope.combatUntil = now + 3;
    scope.nearest = Infinity;
    const target = remaining > PULSE_COOLDOWN - ECHO_SECONDS ? SWEEP_SCALE
        : scope.combatUntil > now ? COMBAT_SCALE : CRUISE_SCALE;
    if (scope.target !== target) {
        scope.from = scope.range;
        scope.target = target;
        scope.started = now;
    }
    const t = Math.min(1, (now - scope.started) / (target === SWEEP_SCALE ? .55 : .85));
    scope.range = scope.from + (target - scope.from) * t * t * (3 - 2 * t);
    return scope.range;
}

// Preserve the first 200 km at 45% of the radius in every mode. Give the
// outer band more room as the instrument zooms out, keeping the scan ring
// at its actual equipment range. Inputs are fractions of the current dial.
export function radarWarpFraction(fraction, combat, scan) {
    if (fraction <= combat) return fraction * (.45 / combat);
    const scanDisplay = .55 + 1.5 * Math.min(.1, combat);
    if (fraction <= scan)
        return .45 + (fraction - combat) * ((scanDisplay - .45) / (scan - combat));
    return scanDisplay + (fraction - scan) * ((1 - scanDisplay) / (1 - scan));
}
