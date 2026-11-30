import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { seededRandom } from '../../src/game/random.js';
import { crossHullRatings } from './combat-score-model.mjs';

const directory = process.env.VR_SCORE_OUT ?? 'output/combat-scores';
const read = file => readFile(join(directory, file), 'utf8');
const write = (file, value) => writeFile(join(directory, file), value);
const plan = JSON.parse(await read('plan.json'));
const kits = plan.kits;
const index = new Map(kits.map(({ id }, i) => [id, i]));
const byHull = new Map(plan.hulls.map(hull => [hull.id, hull]));
const byItem = new Map(plan.stock.map(item => [item.id, item]));
const pointsPerLogOdds = 400 / Math.LN10;
const midpoint = 1500;
const prior = 0.35;
const isLong = bout => bout.seconds > 300;
const pct = value => value === null ? '—' : `${(value * 100).toFixed(1)}%`;
const percentagePoints = value => `${(value * 100).toFixed(1)} pp`;
const count = value => value.toLocaleString('en-US');
const probability = difference => 1 / (1 + Math.exp(-difference));
const scoreFor = odds => midpoint + odds * pointsPerLogOdds;
const pairKey = (a, b) => [a, b].sort().join(':');

function summarize(bouts) {
    const a = bouts.filter(bout => bout.winner === 'a');
    const b = bouts.filter(bout => bout.winner === 'b');
    const hull = wins => wins.length ? wins.reduce((sum, bout) => sum + bout.hullLeft / bout.maxHull, 0) / wins.length : null;
    return { aWins: a.length, bWins: b.length, draws: bouts.length - a.length - b.length,
        slow: bouts.filter(isLong).length, hullA: hull(a), hullB: hull(b) };
}

async function loadMatchups(phase, cases, seeds) {
    const log = (await read(`${phase}.ndjson`)).trim().split('\n').filter(Boolean).map(JSON.parse);
    assert.equal(log.length, cases.length, `${phase} is incomplete`);
    const outcomes = new Map(log.map(({ key, results }) => [key, results]));
    assert.equal(outcomes.size, cases.length, `${phase} has repeated matchups`);
    const starts = seeds.flatMap(seed => [[seed, false], [seed, true]]);
    return cases.map(row => {
        const bouts = outcomes.get(row.key);
        assert.deepEqual(bouts.map(bout => [bout.seed, bout.swap]), starts, row.key);
        for (const bout of bouts) {
            assert.ok(bout.seconds > 0 && bout.seconds <= plan.seconds, row.key);
            if (bout.winner === 'draw') {
                assert.ok(bout.hullLeft === null && ['time', 'mutual'].includes(bout.drawReason), row.key);
                if (bout.drawReason === 'time') assert.equal(bout.seconds, plan.seconds, row.key);
            } else {
                assert.ok(['a', 'b'].includes(bout.winner) && bout.hullLeft > 0 && bout.hullLeft <= bout.maxHull, row.key);
            }
        }
        return { ...row, bouts, ...summarize(bouts) };
    });
}

function fitRatings(rows) {
    const edges = kits.map(() => []);
    for (const row of rows) {
        const a = index.get(row.a), b = index.get(row.b), total = row.aWins + row.bWins;
        edges[a].push({ opponent: b, wins: row.aWins, total });
        edges[b].push({ opponent: a, wins: row.bWins, total });
    }
    const reached = new Set([0]);
    for (const i of reached) for (const { opponent } of edges[i]) reached.add(opponent);
    assert.equal(reached.size, kits.length, 'All fits must share one connected rating scale');
    const ratings = new Float64Array(kits.length);
    for (let iteration = 0; iteration < 1024; iteration++) {
        let largestChange = 0;
        for (let i = 0; i < kits.length; i++) {
            let gradient = -prior * ratings[i], curvature = prior;
            for (const { opponent, wins, total } of edges[i]) {
                const expected = probability(ratings[i] - ratings[opponent]);
                gradient += wins - total * expected;
                curvature += total * expected * (1 - expected);
            }
            const change = Math.max(-0.65, Math.min(0.65, gradient / curvature));
            ratings[i] += change;
            largestChange = Math.max(largestChange, Math.abs(change));
        }
        if (largestChange < 1e-7) return ratings;
    }
    // Verify convergence rather than silently reporting a partially fitted scale.
    assert.fail('Combat score fit did not converge');
}

function designValidation(ratings, training, final = false) {
    const used = new Set(training.map(row => pairKey(row.a, row.b)));
    const bins = [
        { left: 0, right: 25, target: 81, pool: [] },
        { left: 25, right: 75, target: final ? 24 : 32, pool: [] },
        { left: 75, right: 150, target: final ? 12 : 24, pool: [] },
        { left: 150, right: 300, target: final ? 10 : 16, pool: [] },
        { left: 300, right: Infinity, target: final ? 8 : 12, pool: [] },
    ];
    const random = seededRandom(final ? 'combat-score-final-pairs-v1' : 'combat-score-holdout-pairs-v1');
    for (let i = 0; i < kits.length; i++) for (let j = i + 1; j < kits.length; j++) {
        if (kits[i].hull === kits[j].hull || used.has(pairKey(kits[i].id, kits[j].id))) continue;
        const gap = Math.abs(ratings[i] - ratings[j]) * pointsPerLogOdds;
        const bin = bins.find(entry => gap >= entry.left && gap < entry.right);
        const [a, b] = ratings[i] >= ratings[j] ? [i, j] : [j, i];
        bin.pool.push({ a, b, random: random() });
    }
    const cases = [];
    for (const { target, pool } of bins) {
        pool.sort((a, b) => a.random - b.random);
        const seen = new Set();
        const hullCounts = new Map();
        const hullPairs = new Map();
        let selected = 0;
        for (const { a, b } of pool) {
            const left = kits[a], right = kits[b], hullPair = pairKey(left.hull, right.hull);
            if (seen.has(a) || seen.has(b) || (hullPairs.get(hullPair) ?? 0) >= (target > 35 ? 3 : 2)
                || Math.max(hullCounts.get(left.hull) ?? 0, hullCounts.get(right.hull) ?? 0) >= Math.ceil(target / 4)) continue;
            seen.add(a);
            seen.add(b);
            hullPairs.set(hullPair, (hullPairs.get(hullPair) ?? 0) + 1);
            for (const hull of [left.hull, right.hull]) hullCounts.set(hull, (hullCounts.get(hull) ?? 0) + 1);
            cases.push({ key: `${final ? 'final' : 'check'}-${cases.length + 1}`, a: left.id, b: right.id,
                scoreA: scoreFor(ratings[a]), scoreB: scoreFor(ratings[b]), expectedA: probability(ratings[a] - ratings[b]) });
            if (++selected === target) break;
        }
        assert.equal(selected, target, 'Insufficient diverse validation matchups');
    }
    return cases;
}

const training = await loadMatchups('training', plan.cases, plan.seeds);
const directRatings = fitRatings(training);
const selectionCases = designValidation(directRatings, training);
assert.equal(new Set([...plan.seeds, ...plan.validationSeeds]).size, 50, 'Use fresh starts for validation');
if (process.argv.includes('--prepare-validation')) {
    await write('validation-plan.json', JSON.stringify({ fingerprint: plan.fingerprint, cases: selectionCases }, null, 2));
    console.log(`Prepared ${selectionCases.length} unseen cross-hull matchups`);
    process.exit(0);
}

const persisted = JSON.parse(await read('validation-plan.json'));
assert.equal(persisted.fingerprint, plan.fingerprint);
assert.deepEqual(persisted.cases, selectionCases, 'Selection pairs must come from the frozen training fit');
const selection = await loadMatchups('validation', selectionCases, plan.validationSeeds);
const ratings = crossHullRatings(plan, training);
const finalCases = designValidation(ratings, [...training, ...selection], true);
const seedSource = seededRandom('combat-scores:final-check');
const usedSeeds = new Set([...plan.seeds, ...plan.validationSeeds]);
const finalSeeds = [];
while (finalSeeds.length < 25) {
    const seed = Math.floor(seedSource() * 2 ** 31);
    if (!usedSeeds.has(seed)) { finalSeeds.push(seed); usedSeeds.add(seed); }
}
const finalCheck = { fingerprint: plan.fingerprint, seeds: finalSeeds, cases: finalCases };
if (process.argv.includes('--prepare-final-check')) {
    await write('final-check-plan.json', JSON.stringify(finalCheck, null, 2));
    console.log(`Prepared ${finalCases.length} fresh cross-hull tests of the chosen score`);
    process.exit(0);
}
assert.deepEqual(JSON.parse(await read('final-check-plan.json')), finalCheck);
const validation = await loadMatchups('final-check', finalCases, finalSeeds);

function predictionError(rows, ratings) {
    let error = 0, total = 0;
    for (const row of rows) {
        const n = row.aWins + row.bWins;
        const estimate = probability(ratings[index.get(row.a)] - ratings[index.get(row.b)]);
        error += Math.abs(row.aWins - n * estimate);
        total += n;
    }
    return error / total;
}

const verifyBins = [[0, 25], [25, 75], [75, 150], [150, 300], [300, Infinity]];
const calibration = verifyBins.map(([min, max]) => {
    const rows = validation.filter(row => row.scoreA - row.scoreB >= min && row.scoreA - row.scoreB < max);
    const wins = rows.reduce((n, row) => n + row.aWins, 0);
    const losses = rows.reduce((n, row) => n + row.bWins, 0);
    const draws = rows.reduce((n, row) => n + row.draws, 0);
    const expected = rows.reduce((n, row) => n + row.expectedA * (row.aWins + row.bWins), 0) / (wins + losses);
    const decided = rows.filter(row => row.aWins + row.bWins > 0);
    const even = decided.filter(row => {
        const share = row.aWins / (row.aWins + row.bWins);
        return share >= 0.4 && share <= 0.6;
    }).length;
    const sorted = decided.map(row => Math.abs(row.aWins / (row.aWins + row.bWins) - row.expectedA)).sort((a, b) => a - b);
    const error = sorted[Math.floor(sorted.length / 2)];
    return { gap: max === Infinity ? `${min}+` : `${min} to <${max}`, expected, observed: wins / (wins + losses),
        wins, losses, draws, matchups: rows.length, decided: decided.length, even, error };
});

const records = kits.map(kit => ({ kit, wins: 0, losses: 0, draws: 0, rivals: 0, hull: 0, slow: 0 }));
for (const row of training) {
    for (const [id, wins, losses, remaining] of [[row.a, row.aWins, row.bWins, row.hullA], [row.b, row.bWins, row.aWins, row.hullB]]) {
        const record = records[index.get(id)];
        record.wins += wins;
        record.losses += losses;
        record.draws += row.draws;
        record.rivals++;
        record.slow += row.slow;
        record.hull += wins * (remaining ?? 0);
    }
}
const rows = records.map((row, i) => ({ ...row, score: scoreFor(ratings[i]),
    hullOnWins: row.wins ? row.hull / row.wins : null })).sort((a, b) => b.score - a.score);
const byFitScore = new Map(rows.map(row => [row.kit.id, row]));
const shared = new Map(plan.hulls.map(hull => [hull.id,
    rows.find(row => row.kit.hull === hull.id && row.kit.labels.includes('Shared Tier I'))]));
const factory = new Map(plan.hulls.map(hull => [hull.id,
    rows.find(row => row.kit.hull === hull.id && row.kit.labels.includes('Factory fit'))]));
const names = ['guns', 'launchers', 'utility', 'turrets', 'drones'];
const label = id => {
    const match = /^eq-duel-(.*)-([23])$/.exec(id);
    return match ? `${byItem.get(match[1]).name} ${match[2] === '2' ? 'II' : 'III'}` : `${byItem.get(id)?.name ?? id} I`;
};
const loadout = kit => names.map(key => kit[key].map(id => id ? label(key === 'drones' ? `${id}-drone` : id) : 'Empty').join(' + '));
const fitName = kit => byHull.get(kit.hull).name;
const fitTitle = kit => `${fitName(kit)} · ${loadout(kit).filter(Boolean).join(', ')}`;
const formatScore = score => Math.round(score);
const csv = entries => entries.map(row => row.map(value => value == null ? '' : `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n') + '\n';
const percentNumber = value => value == null ? null : (value * 100).toFixed(2);
const csvRows = [
    ['Fit ID', 'Combat score', 'Hull', 'Hull tier', 'Tested variants', 'Guns', 'Launchers', 'Utilities', 'Turrets', 'Drones',
        'Training opponents', 'Wins', 'Losses', 'Draws', 'Mean hull on wins percent', 'Over five minutes'],
    ...rows.map(row => [row.kit.id, formatScore(row.score), fitName(row.kit), byHull.get(row.kit.hull).tier,
        row.kit.labels.join(' / '), ...loadout(row.kit), row.rivals, row.wins, row.losses, row.draws, percentNumber(row.hullOnWins), row.slow]),
];
const stockRows = plan.coverage.map(({ hull, item, tier, fit }) => {
    const part = byItem.get(item), ship = byHull.get(hull), row = byFitScore.get(fit);
    const previous = plan.coverage.find(other => other.hull === hull && other.item === item && other.tier === tier - 1);
    return [ship.name, ship.tier, part.name, part.category, tier, tier > ship.tier, fit, formatScore(row.score),
        Math.round(row.score - shared.get(hull).score), previous ? Math.round(row.score - byFitScore.get(previous.fit).score) : null,
        ...loadout(row.kit), row.rivals, row.wins, row.losses, row.draws, percentNumber(row.hullOnWins)];
});
const matchupRows = [
    ['Phase', 'Matchup', 'Group', 'Fit A', 'Fit B', 'Score A', 'Score B', 'Expected A decisive win percent', 'A wins', 'B wins',
        'Draws', 'A mean hull on wins percent', 'B mean hull on wins percent', 'Over five minutes'],
    ...[['Training', training], ['Model selection', selection], ['Held out', validation]].flatMap(([phase, matches]) => matches.map(row => [phase, row.key, row.group,
        row.a, row.b, formatScore(byFitScore.get(row.a).score), formatScore(byFitScore.get(row.b).score),
        percentNumber(probability(ratings[index.get(row.a)] - ratings[index.get(row.b)])), row.aWins, row.bWins, row.draws,
        percentNumber(row.hullA), percentNumber(row.hullB), row.slow])),
];

function table(headers, content) {
    return [headers, headers.map(() => '---'), ...content].map(cells => `| ${cells.join(' | ')} |`).join('\n');
}
const matches = [...training, ...selection, ...validation];
const duels = matches.length * plan.seeds.length * 2;
const draws = matches.reduce((n, row) => n + row.draws, 0);
const long = matches.reduce((n, row) => n + row.slow, 0);
const near = calibration[0];
const report = `# Voidrunner combat scores

The study ran **${count(duels)} veteran bouts** across ${count(matches.length)} matchups. It rated **${count(kits.length)} complete fits** on ${plan.hulls.length} player-flyable hulls. The stock coverage includes ${plan.stock.length} item families, ${plan.stock.reduce((n, item) => n + item.tiers.length, 0)} item–tier variants and ${count(plan.coverage.length)} compatible hull–item–tier swaps, including over-tier fittings. It also includes factory fits, selected mixed guns, selected support combinations and fits using all gun and missile mounts.

Both pilots used Veteran AI with the same temperament. The field was open and the ships started ${count(plan.startRange)} units apart. Each matchup ran 50 times from 25 mirrored seeds with a ${plan.seconds / 60}-minute cap. ${count(draws)} bouts drew and ${count(long)} lasted more than five minutes. Each export reports remaining hull on wins.

## How to use the score

The score is an Elo-scaled Bradley–Terry fit. A difference of zero predicts a 50% win chance for either fit in a decisive duel. Differences of 25, 50 and 100 predict about 54%, 57% and 64% for the higher-scored fit. The formula is \`1 / (1 + 10^((opponent score - your score) / 400))\`. Draws are counted separately.

The model shares evidence across hulls using the same equipment, accounts for the over-tier reactor load and uses the measured results for each fit. It gives cross-hull bouts four times the weight of same-hull bouts. The first ${selection.length} withheld matchups helped select the method. The mean absolute win-rate error on those pairings fell from ${percentagePoints(predictionError(selection, directRatings))} with the initial ladder to ${percentagePoints(predictionError(selection, ratings))} with the chosen model.

Each score belongs to the exact loadout listed. A single gear swap is measured relative to its test fit. A multi-item build can change firing range, power demand or missile coverage, so the individual gear score changes are unsuitable for addition. Fire Control’s human aim assistance and Radar & Scanner’s contact discovery are outside this AI test. Gear over the hull tier carries the production reactor penalty.

## Check against unseen opponents

The model trained on ${count(training.length)} matchups. The final check used ${validation.length} new cross-hull pairings and fresh seeds, separate from training and model selection. In the closest score band, the higher-scored fit won **${pct(near.observed)} of decisive bouts**, compared with **${pct(near.expected)} predicted**. ${near.even} of the ${near.decided} decisive matchups in that band individually fell between 40% and 60%. A score is a population estimate. Gun and missile interactions can move an individual matchup substantially.

${table(['Score gap', 'Held-out matchups', 'Predicted higher-score wins', 'Actual higher-score wins', 'Draws', 'Individual matchups within 40–60%', 'Median prediction error'],
    calibration.map(row => [row.gap, row.matchups, pct(row.expected), pct(row.observed), row.draws, `${row.even}/${row.decided}`, percentagePoints(row.error)]))}

## Hull score reference

Shared fits use two Tier I Pulse Lasers and one Tier I Seeking Missile rack. Factory fits use the installed starting equipment. The last column gives each hull’s highest measured fit.

${table(['Hull', 'Tier', 'Shared fit', 'Factory fit', 'Highest measured fit'],
    [...plan.hulls].sort((a, b) => shared.get(b.id).score - shared.get(a.id).score).map(hull => {
        const best = rows.find(row => row.kit.hull === hull.id);
        return [hull.name, hull.tier, formatScore(shared.get(hull.id).score), formatScore(factory.get(hull.id).score),
            `${formatScore(best.score)} · ${loadout(best.kit).filter(Boolean).join(', ')}`];
    }))}

## Result files

- [Every scored fit](combat-scores.csv)
- [Stock swap scores by hull, item and tier](stock-swap-scores.csv)
- [All matchups, outcomes and surviving hull](matchups.csv)
- [Raw training duels](training.ndjson)
- [Raw model-selection duels](validation.ndjson)
- [Raw final validation duels](final-check.ndjson)
`;

await Promise.all([
    write('report.md', report), write('combat-scores.csv', csv(csvRows)),
    write('stock-swap-scores.csv', csv([['Hull', 'Hull tier', 'Item', 'Category', 'Item tier', 'Above hull tier', 'Fit ID',
        'Fit score', 'Score change vs shared fit', 'Score change vs previous item tier', 'Guns', 'Launchers', 'Utilities', 'Turrets',
        'Drones', 'Training opponents', 'Wins', 'Losses', 'Draws', 'Mean hull on wins percent'], ...stockRows])),
    write('matchups.csv', csv(matchupRows)),
    write('score-data.json', JSON.stringify({ duels, draws, long, calibration,
        fits: rows.map(row => ({ id: row.kit.id, hull: fitName(row.kit), tier: byHull.get(row.kit.hull).tier, description: fitTitle(row.kit),
            labels: row.kit.labels, score: formatScore(row.score), rivals: row.rivals, wins: row.wins, losses: row.losses,
            draws: row.draws, hull: row.hullOnWins })) }, null, 2)),
]);
console.log(`Verified ${count(duels)} bouts and rendered scores for ${count(kits.length)} fits`);
