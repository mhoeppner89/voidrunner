import { COMBAT_FIT_COEFFICIENTS } from './combatFitCoefficients.js';
import { combatFitFeatures } from './combatFitFeatures.js';

export function combatFitScore(hullId, fit, replacement = null, playerControlled = false) {
    let score = 1500;
    for (const [term, value] of combatFitFeatures(hullId, fit, replacement, playerControlled)) {
        const weight = term === 'player fire control' || term === 'player speed booster' ? 1 : COMBAT_FIT_COEFFICIENTS[term] ?? 0;
        score += weight * value;
    }
    return score;
}
