import { equipmentBaseId } from './equipmentCatalog.js';
import { OUTFIT_ITEMS } from './outfitting.js';
import { SHIPS } from './data.js';
import { higherTierLoadFraction } from './shipStats.js';

const slots = ['guns', 'launchers', 'utility', 'turrets', 'drones'];

// Shared by the fitted rating and its offline calibration. A fit is described
// by installed hardware, tier, and the combinations the duel suite exercised.
export function combatFitFeatures(hullId, fit, replacement = null, playerControlled = false) {
    const counts = new Map();
    const terms = new Map([['bias', 1], [`hull:${hullId}`, 1]]);
    const add = (key, value = 1) => terms.set(key, (terms.get(key) ?? 0) + value);
    const hullTier = SHIPS[hullId].tier;
    const guns = new Set();
    const racks = new Set();
    let overTierLoad = 0;
    for (const slot of slots) {
        const items = fit[slot] ?? [];
        let fitted = 0;
        for (let index = 0; index < items.length; index++) {
            const id = replacement?.slot === slot && replacement.index === index ? replacement.id : items[index];
            if (!id) continue;
            const item = OUTFIT_ITEMS[slot === 'drones' ? `${id}-drone` : id];
            if (!item) continue;
            const base = equipmentBaseId(item.id);
            const tier = item.tier ?? 1;
            const copy = counts.get(base) ?? 0;
            const weight = 1 / (1 + copy * .6);
            counts.set(base, copy + 1);
            overTierLoad += higherTierLoadFraction(tier, hullTier);
            // The Observer controller has neither human aim assist nor the
            // option of using extra speed to deliberately disengage.
            if (playerControlled && base === 'fire-control') {
                terms.set('player fire control', Math.max(terms.get('player fire control') ?? 0, 20 + 12 * tier));
                continue;
            }
            if (playerControlled && base === 'engine-mk2') {
                add('player speed booster', 20 * weight);
                continue;
            }
            if (playerControlled && base === 'radar-mk2') continue;
            add(`item:${base}`, weight);
            if (tier > 1) {
                add(`grade:${slot}:${tier}`, weight);
                add(`grade:${base}:${tier}`, weight);
            }
            if (slot === 'guns') guns.add(base);
            if (slot === 'launchers') racks.add(base);
            fitted++;
        }
        if (fitted) add(`mounts:${slot}`, 1 + Math.log2(fitted));
    }
    if (overTierLoad) add('reactor load', Math.min(.9, overTierLoad));
    for (const gun of guns) {
        add(`hull-gun:${hullId}:${gun}`);
        for (const rack of racks) add(`gun-rack:${gun}:${rack}`);
    }
    if (guns.size > 1) add(`gun-mix:${[...guns].sort().join('+')}`);
    return terms;
}
