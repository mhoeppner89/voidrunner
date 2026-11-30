import assert from 'node:assert/strict';

const probability = n => 1 / (1 + Math.exp(-n));
const itemTier = id => Number(id.startsWith('eq-duel-') ? id.at(-1) : 1);
const weaponBase = id => id?.replace(/^eq-duel-(.*)-[23]$/, '$1');
const mountTypes = ['guns', 'launchers', 'utility', 'turrets', 'drones'];

// Fit one scalar per kit while sharing evidence across hulls and armaments.
// A local residual lets a measured swap differ from its average across hulls.
export function crossHullRatings(plan, matches) {
    const kitIndex = new Map(plan.kits.map((kit, i) => [kit.id, i]));
    const hullTier = new Map(plan.hulls.map(hull => [hull.id, hull.tier]));
    const names = new Map();
    const terms = [];
    function feature(name, prior, value = 1) {
        if (!names.has(name)) {
            names.set(name, terms.length);
            terms.push({ prior, edges: [], value: 0 });
        }
        return [names.get(name), value];
    }
    const vectors = plan.kits.map(kit => {
        const armament = JSON.stringify(mountTypes.map(key => kit[key]));
        const main = weaponBase(kit.guns.filter(Boolean).at(-1));
        const powerLoad = mountTypes.slice(0, -1).flatMap(key => kit[key].filter(Boolean)).reduce((sum, id) => {
            const gap = Math.max(0, itemTier(id) - hullTier.get(kit.hull));
            return sum + .125 * gap * (gap + 1);
        }, 0);
        return [feature(`hull:${kit.hull}`, .25), feature(`fit:${kit.id}`, 10), feature(`armament:${armament}`, 1.5),
            feature(`profile:${kit.hull}/${main}`, 4), feature('over-tier power load', 1, powerLoad)];
    });
    for (const { a, b, aWins, bWins } of matches) {
        const left = kitIndex.get(a), right = kitIndex.get(b);
        const weight = plan.kits[left].hull === plan.kits[right].hull ? .25 : 1;
        const edge = { wins: aWins * weight, total: (aWins + bWins) * weight, logit: 0 };
        const difference = new Map(vectors[left]);
        for (const [id, value] of vectors[right]) difference.set(id, (difference.get(id) ?? 0) - value);
        for (const [id, value] of difference) if (value) terms[id].edges.push({ edge, value });
    }
    for (let iteration = 0; iteration < 30000; iteration++) {
        let largestStep = 0;
        for (const term of terms) {
            let gradient = -term.prior * term.value, curvature = term.prior;
            for (const { edge, value } of term.edges) {
                const expected = probability(edge.logit);
                gradient += value * (edge.wins - edge.total * expected);
                curvature += value ** 2 * edge.total * expected * (1 - expected);
            }
            const step = Math.max(-.6, Math.min(.6, gradient / curvature));
            term.value += step;
            largestStep = Math.max(largestStep, Math.abs(step));
            for (const { edge, value } of term.edges) edge.logit += step * value;
        }
        if (largestStep < 1e-6) {
            const ratings = vectors.map(vector => vector.reduce((sum, [id, value]) => sum + value * terms[id].value, 0));
            const center = ratings.reduce((sum, value) => sum + value, 0) / ratings.length;
            return ratings.map(value => value - center);
        }
    }
    assert.fail('Cross-hull combat score fit did not converge');
}
