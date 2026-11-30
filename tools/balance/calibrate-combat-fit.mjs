import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { combatFitFeatures } from '../../src/game/combatFitFeatures.js';
import { createEquipmentRecord } from '../../src/game/equipmentInventory.js';

const directory = process.env.VR_SCORE_OUT ?? 'output/combat-scores';
const read = async file => JSON.parse(await readFile(join(directory, file), 'utf8'));
const [plan, report] = await Promise.all([read('plan.json'), read('score-data.json')]);
const byId = new Map(report.fits.map(row => [row.id, row]));
assert.equal(plan.kits.length, byId.size);
for (const { id, tiers } of plan.stock) for (const tier of tiers) {
    if (tier > 1) createEquipmentRecord(id, { id: `eq-duel-${id}-${tier}`, tier });
}
const terms = new Map();
const rows = plan.kits.map(kit => {
    const { score, rivals } = byId.get(kit.id);
    const row = { result: score, weight: Math.min(3, Math.sqrt(rivals)), predicted: 1500 };
    for (const [key, value] of combatFitFeatures(kit.hull, kit)) {
        if (!terms.has(key)) terms.set(key, { coefficient: 0, rows: [], support: 0 });
        const term = terms.get(key);
        term.rows.push([row, value]);
        term.support += row.weight * value * value;
    }
    return row;
});
// Ridge shrinkage keeps lightly sampled differences from creating large kill
// discounts. The runtime projection can score fittings outside the duel panel.
let converged = false;
for (let iteration = 0; iteration < 3000; iteration++) {
    let max = 0;
    for (const [key, term] of terms) {
        const prior = key === 'bias' ? .03 : key.startsWith('hull:') ? .3 : 4;
        const change = (term.rows.reduce((sum, [row, value]) => sum + row.weight * value * (row.result - row.predicted), 0)
            - prior * term.coefficient) / (term.support + prior);
        term.coefficient += change;
        for (const [row, value] of term.rows) row.predicted += change * value;
        max = Math.max(max, Math.abs(change));
    }
    if (max < .005) { converged = true; break; }
}
assert.ok(converged, 'Combat projection did not converge');
const coefficients = Object.fromEntries([...terms]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, { coefficient }]) => [key, Math.round(coefficient)])
    .filter(([, coefficient]) => coefficient !== 0));
const destination = new URL('../../src/game/combatFitCoefficients.js', import.meta.url);
await writeFile(destination, `// Fitted to ${report.duels.toLocaleString('en-US')} veteran duel outcomes. Regenerate with tools/balance/calibrate-combat-fit.mjs.\nexport const COMBAT_FIT_COEFFICIENTS = Object.freeze(${JSON.stringify(coefficients, null, 4)});\n`);
const error = rows.reduce((sum, row) => sum + Math.abs(row.result - row.predicted), 0) / rows.length;
console.log(`Projected ${rows.length} measured loadouts with ${Object.keys(coefficients).length} coefficients. Mean absolute rating error ${error.toFixed(1)} points.`);
