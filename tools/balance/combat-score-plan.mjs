import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { SHIPS } from '../../src/game/data.js';
import { shopEquipmentTiers } from '../../src/game/equipmentInventory.js';
import { BASE_OUTFIT_ITEMS, HULL_HARDPOINTS, createOutfittingState } from '../../src/game/outfitting.js';
import { seededRandom } from '../../src/game/random.js';
import { PLAYER_FLYABLE_HULLS } from '../../src/game/shipPool.js';
import { SECONDS, SEEDS, START_RANGE } from './veteran-duel-worker.mjs';

const hulls = PLAYER_FLYABLE_HULLS;
const fields = ['guns', 'launchers', 'utility', 'turrets', 'drones'];
const droneItems = { 'pdc-drone': 'pdc', 'repair-drone': 'repair' };
const sectors = { gun: 'guns', launcher: 'launchers', turret: 'turrets', power: 'utility', drive: 'utility',
    defense: 'utility', utility: 'utility', drone: 'droneBays' };
const systems = ['power', 'drive', 'defense'];

function stockCatalog() {
    return Object.values(BASE_OUTFIT_ITEMS).filter(item => !item.lootOnly && (
        ['gun', 'launcher', 'turret', ...systems].includes(item.category)
        || ['fire-control', 'radar-mk2', ...Object.keys(droneItems)].includes(item.id)
    )).map(({ id, name, category, availability }) => ({
        id, name, category, tiers: category === 'drone' ? [1] : [1, 2, 3].filter(tier => availability.some(
            port => shopEquipmentTiers(port).includes(tier))),
    }));
}

export const itemAt = (id, tier) => tier === 1 ? id : `eq-duel-${id}-${tier}`;
export const pairKey = (a, b) => [a, b].sort().join(':');
const matchupSeeds = key => {
    const random = seededRandom(`combat-scores:${key}`);
    const values = new Set(key === 'fit' ? SEEDS : []);
    while (values.size < 25) values.add(Math.floor(random() * 2 ** 31));
    return [...values];
};

export async function makePlan() {
    const stock = stockCatalog();
    const kits = [];
    const bySignature = new Map();
    const cases = [];
    const pairs = new Set();
    const coverage = [];
    function kit(hull, label, equipment) {
        const fieldsByName = Object.fromEntries(fields.map(key => {
            const items = [...(equipment[key] ?? [])];
            while (items.length && !items.at(-1)) items.pop();
            return [key, items];
        }));
        const signature = JSON.stringify([hull, fieldsByName]);
        const prior = bySignature.get(signature);
        if (prior) {
            if (!prior.labels.includes(label)) prior.labels.push(label);
            return prior;
        }
        const row = { id: `fit-${kits.length + 1}`, hull, labels: [label], ...fieldsByName };
        kits.push(row);
        bySignature.set(signature, row);
        return row;
    }
    function add(group, a, b) {
        const pair = pairKey(a.id, b.id);
        if (a === b || pairs.has(pair)) return;
        pairs.add(pair);
        cases.push({ key: `train-${cases.length + 1}`, group, a: a.id, b: b.id });
    }

    const anchor = new Map(hulls.map(hull => [hull, kit(hull, 'Shared Tier I', {
        guns: ['pulse-cannon', 'pulse-cannon'], launchers: ['seeker-launcher'],
    })]));
    for (let i = 0; i < hulls.length; i++) for (let j = i + 1; j < hulls.length; j++)
        add('Hull anchors', anchor.get(hulls[i]), anchor.get(hulls[j]));

    const factory = createOutfittingState(hulls).loadouts;
    const commonBuilds = [
        ['Pulse + Beam, seekers', ['pulse-cannon', 'beam-emitter'], 'seeker-launcher'],
        ['Ion + Scatter, seekers', ['ion-blaster', 'ripper'], 'seeker-launcher'],
        ['Pulse + Scatter, anti-shield seekers', ['pulse-cannon', 'ripper'], 'shield-seeker-launcher'],
        ['Pulse + Scatter, anti-shield swarms', ['pulse-cannon', 'ripper'], 'shield-swarm-launcher'],
        ['Ion + Scatter, anti-shield swarms', ['ion-blaster', 'ripper'], 'shield-swarm-launcher'],
        ['Gauss + Beam, regular swarms', ['gauss-cannon', 'beam-emitter'], 'swarm-launcher'],
    ];
    const bridge = new Map();
    for (const hull of hulls) {
        const baseline = anchor.get(hull);
        const hullTier = SHIPS[hull].tier;
        const mounts = HULL_HARDPOINTS[hull];
        const ownTier = kit(hull, 'Shared fit at hull tier', { guns: baseline.guns.map(id => itemAt(id, hullTier)),
            launchers: baseline.launchers.map(id => itemAt(id, hullTier)) });
        const emptyRack = kit(hull, 'Two Pulse Lasers with empty launcher', { guns: baseline.guns });
        const factoryKit = kit(hull, 'Factory fit', factory[hull]);
        add('Factory and tier', ownTier, baseline);
        add('Factory and tier', factoryKit, baseline);
        add('Stock gear variations', emptyRack, baseline);

        for (const part of stock) {
            if (!mounts[sectors[part.category]].length) continue;
            let previous = part.category === 'launcher' ? emptyRack : baseline;
            for (const tier of part.tiers) {
                const equipped = itemAt(part.id, tier);
                const field = part.category === 'drone' ? 'drones' : sectors[part.category];
                const items = part.category === 'gun' ? ['pulse-cannon', equipped] : [droneItems[part.id] ?? equipped];
                const fitted = kit(hull, `${part.name} ${['', 'I', 'II', 'III'][tier]}`, { ...baseline, [field]: items });
                coverage.push({ hull, item: part.id, tier, fit: fitted.id });
                add('Stock gear variations', fitted, previous);
                previous = fitted;
            }
        }

        const anchors = [ownTier, factoryKit];
        for (const tier of [...new Set([1, hullTier])]) for (const [name, guns, launcher] of commonBuilds) {
            const fit = kit(hull, `${name} · Tier ${['', 'I', 'II', 'III'][tier]}`, {
                guns: guns.map(id => itemAt(id, tier)), launchers: [itemAt(launcher, tier)],
            });
            add('Mixed builds', fit, tier === 1 ? baseline : ownTier);
            if (tier === hullTier) anchors.push(fit);
        }

        const tierFit = anchors[5]; // Pulse + Scatter and anti-shield swarms at the hull's tier.
        const support = kit(hull, 'Mixed guns with thrusters, reactor and shield capacity', {
            ...tierFit, utility: ['thrusters-mk2', 'sustained-reactor', 'shield-mk2'].slice(0, mounts.utility.length)
                .map(id => itemAt(id, hullTier)),
        });
        add('Mixed builds', support, tierFit);
        const full = kit(hull, 'All gun and missile mounts, with combat support', {
            ...support,
            guns: Array.from({ length: mounts.guns.length }, (_, i) => tierFit.guns[i === mounts.guns.length - 1 ? 1 : i % 2]),
            launchers: mounts.launchers.map(() => tierFit.launchers[0]),
            turrets: mounts.turrets.length ? [itemAt('pdc', hullTier)] : [],
            drones: mounts.droneBays.length ? ['pdc'] : [],
        });
        add('Mixed builds', full, support);
        bridge.set(hull, [...anchors, support, full]);
    }

    // Compare selected equipment-rich kits directly across hulls. The rest of
    // the stock variations remain connected through their same-hull controls.
    for (let i = 0; i < hulls.length; i++) {
        const lane = bridge.get(hulls[i]);
        for (let slot = 0; slot < lane.length; slot++) {
            const other = hulls[(i + 1 + slot % 4) % hulls.length];
            add('Cross-hull equipment', lane[slot], bridge.get(other)[(slot + 1) % lane.length]);
        }
    }

    assert.ok(kits.every(kit => cases.some(row => row.a === kit.id || row.b === kit.id)), 'Every scored fit must be tested');
    const code = createHash('sha256');
    for (const file of ['combat-score-plan.mjs', 'veteran-duel-worker.mjs', '../../src/game/data.js', '../../src/game/leagueContent.js',
        '../../src/game/combatPlanning.js', '../../src/game/combatPiloting.js', '../../src/game/game.js',
        '../../src/game/weapons.js', '../../src/game/outfitting.js', '../../src/game/droneData.js', '../../src/game/shipStats.js'])
        code.update(await readFile(new URL(file, import.meta.url)));
    return { version: 1, fingerprint: code.digest('hex'), seconds: SECONDS, startRange: START_RANGE,
        seeds: matchupSeeds('fit'), validationSeeds: matchupSeeds('validation'), stock, coverage, kits, cases,
        hulls: hulls.map(id => ({ id, name: SHIPS[id].name, tier: SHIPS[id].tier })) };
}
