import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SHIPS } from '../../src/game/data.js';

const directory = process.env.VR_DUEL_OUT ?? 'output/duel-balance';
const read = file => readFile(join(directory, file), 'utf8');
const write = (file, data) => writeFile(join(directory, file), data);

function readLog(raw) {
    const entries = raw.trim().split('\n').filter(Boolean).map(line => {
        const row = JSON.parse(line);
        return [row.key, row.results];
    });
    const lookup = new Map(entries);
    assert.equal(lookup.size, entries.length, 'Duplicate scenario');
    return lookup;
}

const [rawPlan, rawInitial] = await Promise.all([read('plan.json'), read('results.ndjson')]);
const { cases, kits, seeds, stock, seconds, startRange, tierHulls } = JSON.parse(rawPlan);
const initial = readLog(rawInitial);
const kitById = new Map(kits.map(kit => [kit.id, kit]));
const itemById = new Map(stock.map(item => [item.id, item]));
const hullName = id => SHIPS[id].name;
const roman = ['', 'I', 'II', 'III'];
const fmt = number => number.toLocaleString('en-US');
const percent = number => number == null ? '—' : `${(number * 100).toFixed(1)}%`;
const startKey = bout => `${bout.seed}:${bout.swap}`;
const slowSeconds = 300;
const isSlow = bout => bout.seconds > slowSeconds;
const expected = seeds.flatMap(seed => [`${seed}:false`, `${seed}:true`]).sort();
assert.equal(initial.size, cases.length);
const scenarios = cases.map(row => {
    const bouts = initial.get(row.key);
    assert.deepEqual(bouts.map(startKey).sort(), expected, row.key);
    bouts.forEach(bout => {
        assert.ok(['a', 'b', 'draw'].includes(bout.winner) && bout.seconds > 0 && bout.seconds <= seconds, row.key);
        if (bout.winner === 'draw') {
            assert.ok(['time', 'mutual'].includes(bout.drawReason) && bout.hullLeft === null && bout.maxHull === null, row.key);
            if (bout.drawReason === 'time') assert.equal(bout.seconds, seconds);
        } else {
            assert.ok(Number.isFinite(bout.hullLeft) && Number.isFinite(bout.maxHull), row.key);
            assert.ok(bout.hullLeft > 0 && bout.hullLeft <= bout.maxHull && !bout.drawReason, row.key);
        }
    });
    return { ...row, a: kitById.get(row.a), b: kitById.get(row.b), bouts };
});

function summarize(bouts, side = 'a') {
    const wins = bouts.filter(bout => bout.winner === side);
    const draws = bouts.filter(bout => bout.winner === 'draw');
    const stats = { n: bouts.length, wins: wins.length, losses: bouts.length - wins.length - draws.length, draws: draws.length };
    return { ...stats, winRate: stats.wins / stats.n,
        hullLeft: wins.length ? wins.reduce((sum, bout) => sum + bout.hullLeft / bout.maxHull, 0) / wins.length : null };
}
const record = stats => `${stats.wins}–${stats.losses}–${stats.draws}`;
function fromSide(row, side) {
    return side === 'a' ? row.bouts : row.bouts.map(bout => ({ ...bout,
        winner: bout.winner === 'draw' ? 'draw' : bout.winner === 'a' ? 'b' : 'a' }));
}

// Fit Elo's expected-score curve in a batch so written result order has no effect.
// Small shrinkage keeps estimates finite for builds that beat every opponent.
function elo(matches, aKey, bKey) {
    const ids = [...new Set(matches.flatMap(row => [aKey(row), bKey(row)]))];
    const ratings = new Map(ids.map(id => [id, 1500]));
    const fixtures = matches.map(row => {
        const stats = summarize(row.bouts);
        return [aKey(row), bKey(row), stats.n, stats.wins + 0.5 * stats.draws];
    });
    const totals = new Map(ids.map(id => [id, fixtures.reduce((n, [a, b, count]) => n + ((id === a || id === b) ? count : 0), 0)]));
    for (let iteration = 0; iteration < 1200; iteration++) {
        const errors = new Map(ids.map(id => [id, 0]));
        for (const [a, b, n, score] of fixtures) {
            const expected = n / (1 + 10 ** ((ratings.get(b) - ratings.get(a)) / 400));
            errors.set(a, errors.get(a) + score - expected);
            errors.set(b, errors.get(b) + expected - score);
        }
        let largestStep = 0;
        for (const id of ids) {
            const rating = ratings.get(id);
            const step = 200 * errors.get(id) / totals.get(id) - 0.005 * (rating - 1500);
            ratings.set(id, rating + step);
            largestStep = Math.max(largestStep, Math.abs(step));
        }
        if (largestStep < 0.001) break;
    }
    return ratings;
}

const panelRows = panel => scenarios.filter(row => row.panel === panel);
function ladder(panel, key) {
    const matches = panelRows(panel);
    const ratings = elo(matches, row => key(row, 'a'), row => key(row, 'b'));
    return [...ratings].map(([id, rating]) => ({ id, rating: Math.round(rating), ...summarize(matches.flatMap(row => {
        if (key(row, 'a') === id) return row.bouts;
        if (key(row, 'b') === id) return fromSide(row, 'b');
        return [];
    })) })).sort((a, b) => b.rating - a.rating);
}
const shared = ladder('shared-hulls', (row, side) => row[side].hull);
const factory = ladder('factory-hulls', (row, side) => row[side].hull);
const guns = ladder('hestia-guns', (row, side) => side === 'a' ? row.itemA : row.itemB);
const equipmentPanels = new Map();
for (const row of panelRows('equipment')) {
    const key = `${row.item}:${row.tier}:${row.context}`;
    if (!equipmentPanels.has(key)) equipmentPanels.set(key, []);
    equipmentPanels.get(key).push(row);
}
const equipment = [...equipmentPanels.values()].map(rows => {
    const { item, tier, context, family } = rows[0];
    const bouts = rows.flatMap(row => row.bouts);
    return { item, name: itemById.get(item).name, tier, context, family, hulls: rows.length,
        ...summarize(bouts), controlHull: summarize(bouts, 'b').hullLeft };
});
const upgrades = panelRows('equipment').filter(row => row.tier > 1);
const aboveHullTier = row => row.tier > SHIPS[row.hull].tier;
const tierGroups = [
    ['Within hull tier', upgrades.filter(row => !aboveHullTier(row))],
    ['Above hull tier', upgrades.filter(aboveHullTier)],
];
const all = scenarios.flatMap(row => row.bouts);
const slow = all.filter(isSlow).length;
const timedOut = all.filter(bout => bout.drawReason === 'time').length;
const mutual = all.filter(bout => bout.drawReason === 'mutual').length;
const hestiaDraws = scenarios.filter(row => row.a.hull === 'wayfarer' || row.b.hull === 'wayfarer')
    .flatMap(row => row.bouts).filter(bout => bout.winner === 'draw').length;
const mirror = panelRows('mirror-control').flatMap(row => row.bouts);
const mirrorFirst = mirror.filter(bout => bout.winner === (bout.swap ? 'b' : 'a')).length;
const mirrorSecond = mirror.filter(bout => bout.winner === (bout.swap ? 'a' : 'b')).length;
const scatter = panelRows('hestia-guns').find(row => [row.itemA, row.itemB].sort().join() === 'beam-emitter,ripper');
const scatterSide = scatter.itemA === 'ripper' ? 'a' : 'b';
const scatterStats = summarize(scatter.bouts, scatterSide);
const beamStats = summarize(scatter.bouts, scatterSide === 'a' ? 'b' : 'a');
const panelNames = { 'shared-hulls': 'Hull round robin, shared fit', 'factory-hulls': 'Hull round robin, factory fit',
    'mirror-control': 'Identical-fit controls', equipment: 'One-item equipment changes', 'hestia-guns': 'Hestia single-gun round robin',
    'gear-head-to-head': 'Direct gear comparisons on Hestia and Atlas' };

const csvCell = value => value == null ? '' : `"${String(value).replaceAll('"', '""')}"`;
const csv = rows => rows.map(row => row.map(csvCell).join(',')).join('\n') + '\n';
const pctNumber = number => number == null ? null : (100 * number).toFixed(2);
const csvStats = stats => [stats.n, stats.wins, stats.losses, stats.draws, pctNumber(stats.winRate), pctNumber(stats.hullLeft)];
const statsColumns = ['Duels', 'Wins', 'Losses', 'Draws', 'Win percent', 'Mean winner hull percent'];
const fitFields = ['guns', 'launchers', 'utility', 'turrets', 'drones'];
function itemName(id) {
    const tier = /^eq-duel-(.*)-(2|3)$/.exec(id);
    return tier ? `${itemById.get(tier[1]).name} ${roman[Number(tier[2])]}` : itemById.get(id)?.name ?? id;
}
const fit = kit => fitFields.map(field => kit[field].filter(Boolean).map(itemName).join(' + '));
const fitSummary = kit => fit(kit).filter(Boolean).join(', ');
const duelColumns = ['Scenario', 'Panel', 'Side A hull', 'Side B hull', 'Seed', 'Side A started second', 'Winner',
    'Simulated seconds', 'Over 5 minutes', 'Draw reason', 'Winner hull points', 'Winner max hull points', 'Winner hull percent'];
function duelRow(row, bout) {
    return [row.key, row.panel, hullName(row.a.hull), hullName(row.b.hull), bout.seed, bout.swap, bout.winner.toUpperCase(),
        bout.seconds.toFixed(3), isSlow(bout), bout.drawReason, bout.hullLeft, bout.maxHull,
        pctNumber(bout.maxHull === null ? null : bout.hullLeft / bout.maxHull)];
}
const files = [
    ['hull-rankings.csv', csv([['Panel', 'Hull', 'Elo', ...statsColumns], ...[['Shared fit', shared], ['Factory fit', factory]].flatMap(
        ([panel, rows]) => rows.map(row => [panel, hullName(row.id), row.rating, ...csvStats(row)]))])],
    ['equipment-results.csv', csv([['Item', 'Category', 'Tier', 'Baseline guns', 'Hulls tested', ...statsColumns, 'Mean control winner hull percent'],
        ...equipment.map(row => [row.name, row.family, row.tier, row.context === 'pulse' ? 'Two Pulse Lasers' : 'Pulse Laser + Beam Laser Cannon',
            row.hulls, ...csvStats(row), pctNumber(row.controlHull)])])],
    ['upgrade-results-by-hull-tier.csv', csv([['Item', 'Category', 'Upgrade tier', 'Hull tier group', 'Hulls tested', ...statsColumns],
        ...[...equipmentPanels.values()].filter(rows => rows[0].tier > 1).flatMap(rows => {
            const { item, family, tier } = rows[0];
            return tierGroups.flatMap(([group, fixtures]) => {
                const entries = rows.filter(row => fixtures.includes(row));
                return entries.length ? [[itemById.get(item).name, family, tier, group, entries.length,
                    ...csvStats(summarize(entries.flatMap(row => row.bouts)))]] : [];
            });
        })])],
    ['matchups.csv', csv([['Scenario', 'Panel', 'Side A hull', ...fitFields.map(field => `A ${field}`), 'Side B hull',
        ...fitFields.map(field => `B ${field}`), ...statsColumns.map(label => `A ${label}`), 'B mean winner hull percent', 'Over 5 minutes'],
    ...scenarios.map(row => [row.key, row.panel, hullName(row.a.hull), ...fit(row.a), hullName(row.b.hull), ...fit(row.b),
        ...csvStats(summarize(row.bouts)), pctNumber(summarize(row.bouts, 'b').hullLeft), row.bouts.filter(isSlow).length])])],
    ['duels.csv', csv([duelColumns, ...scenarios.flatMap(row => row.bouts.map(bout => duelRow(row, bout)))])],
    ['slow-duels.csv', csv([[...duelColumns, 'Side A fit', 'Side B fit'], ...scenarios.flatMap(row => row.bouts.filter(isSlow)
        .map(bout => [...duelRow(row, bout), fitSummary(row.a), fitSummary(row.b)]))])],
];

function table(headers, rows) {
    return [headers, headers.map(() => '---'), ...rows].map(row => `| ${row.join(' | ')} |`).join('\n');
}
const ladderTable = (rows, name) => table(['Rank', 'Ship or gun', 'W–L–D', 'Mean hull on wins', 'Elo'], rows.map((row, index) =>
    [index + 1, name(row.id), record(row), percent(row.hullLeft), row.rating]));
const tiers = equipment.filter(row => row.context === 'pulse' && row.family !== 'utility');
const sorts = (a, b) => b.winRate - a.winRate || b.n - a.n;
const gearTable = rows => table(['Item', 'Tier', 'Baseline', 'Hulls', 'W–L–D', 'Win rate', 'Mean hull on wins'], rows.map(row => [
    row.name, roman[row.tier], row.tier > 1 ? `Tier ${roman[row.tier - 1]}` : row.family === 'gun' ? 'Pulse Laser I' : 'Empty slot',
    row.hulls, record(row), percent(row.winRate), percent(row.hullLeft),
]));
const repeatDraws = scenarios.map(row => ({ ...row, draws: row.bouts.filter(bout => bout.winner === 'draw').length,
    slow: row.bouts.filter(isSlow).length }))
    .filter(row => row.slow > 0).sort((a, b) => b.draws - a.draws || b.slow - a.slow || a.key.localeCompare(b.key)).slice(0, 10);
const kitName = kit => `${hullName(kit.hull)} (${fitSummary(kit)})`;
const itemCount = stock.reduce((sum, item) => sum + item.tiers.length, 0);
let traceSection = '';
if (process.argv.includes('--trace')) {
    const { duel } = await import('./veteran-duel-worker.mjs');
    const traceFixtures = [
        scenarios.find(row => row.hull === 'wayfarer' && row.item === 'pulse-cannon' && row.tier === 2),
        scenarios.find(row => row.hull === 'wayfarer' && row.item === 'ripper' && row.tier === 1),
        scenarios.find(row => row.hull === 'speedster' && row.item === 'ripper' && row.tier === 3),
        panelRows('shared-hulls').find(row => row.a.hull === 'wayfarer' && row.b.hull === 'mule'),
        panelRows('factory-hulls').find(row => row.bouts.some(bout => bout.drawReason === 'time')),
    ].filter(Boolean);
    const traces = [];
    for (const row of traceFixtures) {
        const expected = row.bouts.find(bout => bout.drawReason === 'time');
        if (!expected) continue;
        const samples = [];
        const actual = duel(row.a, row.b, expected.seed, expected.swap, seconds, (sim, ships) => {
            const [a, b] = expected.swap ? [ships[1], ships[0]] : ships;
            const distance = Math.hypot(...a.position.map((value, i) => value - b.position[i]));
            const status = ship => [pctNumber(ship.hull / ship.maxHull), pctNumber(ship.shield / ship.maxShield),
                ship.energy.toFixed(2), ship.combatFit.missiles];
            samples.push({ time: sim.save.world.time, distance, projectiles: sim.projectileCounter, a: status(a), b: status(b) });
        });
        assert.deepEqual(actual, expected, `Trace changed ${row.key}`);
        traces.push({ row, expected, samples });
    }
    const readings = ['hull percent', 'shield percent', 'energy', 'missiles'];
    files.push(['slow-duel-traces.csv', csv([['Scenario', 'Seed', 'Side A started second', 'Seconds', 'Distance', 'Projectiles spawned',
        ...readings.map(label => `A ${label}`), ...readings.map(label => `B ${label}`)], ...traces.flatMap(({ row, expected, samples }) =>
        samples.map(sample => [row.key, expected.seed, expected.swap, sample.time, sample.distance.toFixed(1), sample.projectiles,
            ...sample.a, ...sample.b]))])]);
    const intact = traces.filter(entry => {
        const end = entry.samples.at(-1);
        return Number(end.a[0]) === 100 && Number(end.b[0]) === 100;
    }).length;
    const sample = traces[0]?.samples;
    if (sample?.length) {
        const lowestShield = Math.min(...sample.flatMap(step => [Number(step.a[1]), Number(step.b[1])]));
        const atCutoff = sample.at(-1);
        traceSection = `
I replayed ${traces.length} timed-out bouts with the same seeds and sampled both ships every minute. In ${intact}, both ships still had full hull at ten minutes. In the ${kitName(traces[0].row.a)} trial, the ships fired ${fmt(atCutoff.projectiles)} projectiles between them. The lowest shield reading was ${lowestShield.toFixed(0)}%, and shields finished at ${Number(atCutoff.a[1]).toFixed(0)}% and ${Number(atCutoff.b[1]).toFixed(0)}%. These samples show how shields recover between firing passes in some slow duels. [One-minute replay samples](slow-duel-traces.csv)
`;
    }
}
const report = `# Voidrunner veteran duel balance

${fmt(all.length)} duels across ${fmt(scenarios.length)} scenarios and ${shared.length} player-flyable hulls. Each matchup ran ten times. Both pilots used veteran AI. The field was empty and ships started ${fmt(startRange)} units apart, beyond gun and missile range.

**${fmt(all.length - timedOut - mutual)} duels produced a winner and ${fmt(timedOut + mutual)} (${percent((timedOut + mutual) / all.length)}) drew.** ${fmt(timedOut)} hit the ${seconds / 60}-minute cap and ${fmt(mutual)} ended in mutual destruction. ${fmt(slow)} (${percent(slow / all.length)}) lasted more than five minutes. Remaining hull is the winner’s hull meter as a share of its fitted maximum. Draws and losses are excluded from that average.

## Hestia single-gun duel

**Scatter Cannon won ${scatterStats.wins} of ${scatterStats.n}, Beam Laser Cannon won ${beamStats.wins}, and ${scatterStats.draws} drew.** Mean hull on wins was ${percent(scatterStats.hullLeft)} for Scatter Cannon and ${percent(beamStats.hullLeft)} for Beam Laser Cannon. Both Hestias used one gun and left the other mounts empty.

${ladderTable(guns, id => itemById.get(id).name)}

## Hulls with a shared fit

Each hull carried two Tier I Pulse Lasers and one Tier I Seeking Missiles rack, leaving other mounts empty. Each faced all fourteen other hulls.

${ladderTable(shared, hullName)}

## Hulls with their factory fits

${ladderTable(factory, hullName)}

## Stock equipment

The study covers ${stock.length} stock item families and ${itemCount} stock item-tier combinations. Tier I swaps span all compatible hulls. Tier II and III swaps compare against the preceding tier on ${tierHulls.map(hullName).join(', ')} where the mount exists. The gun trials swap one of two Pulse Lasers and leave the other in place. Other Tier I trials fill an empty slot. A second gun fit, with Pulse Laser and Beam Laser Cannon, repeats Tier I system tests on the six representative hulls. Equipment results are relative to their listed baseline.

### Upgrading within and above the hull tier

${table(['Tier II or III upgrade', 'W–L–D against prior tier', 'Win rate', 'Mean hull on wins'], tierGroups.map(([group, rows]) => {
    const stats = summarize(rows.flatMap(row => row.bouts));
    return [group, record(stats), percent(stats.winRate), percent(stats.hullLeft)];
}))}

The game subtracts 25% of base reactor output per item one tier above the hull and 75% per item two tiers above. The pooled item results below include both power budgets. The tier breakdown lists them separately for every item.

### Biggest Tier I win shares against their baseline

${gearTable(tiers.filter(row => row.tier === 1).sort(sorts).slice(0, 10))}

### Biggest Tier II and III win shares against the previous tier

${gearTable(tiers.filter(row => row.tier > 1).sort(sorts).slice(0, 10))}

Fire Control’s player aim assistance and Radar & Scanner’s player contact discovery require pilot-controlled tests. The report includes their fitted AI results so the equipment table stays complete. Open-space one-on-one results measure this pilot and its weapon behavior under those conditions. Read an individual 10-duel result as an initial estimate and look for patterns across hulls and fits.

## Draws and slow duels

Every duel strictly over five minutes is flagged in the individual results and listed in the slow-duel export. Hestia took part in ${fmt(hestiaDraws)} of the ${fmt(timedOut + mutual)} draws (${percent(hestiaDraws / (timedOut + mutual))}).
${traceSection}

${table(['Panel', 'Duels', 'Draws', 'Draw rate', 'Over 5 minutes'], Object.entries(panelNames).map(([panel, name]) => {
    const bouts = panelRows(panel).flatMap(row => row.bouts);
    const { n, draws } = summarize(bouts);
    return [name, fmt(n), fmt(draws), percent(draws / n), fmt(bouts.filter(isSlow).length)];
}))}

${repeatDraws.length ? table(['Matchup', 'Side A', 'Side B', 'Draws out of 10', 'Over 5 minutes'], repeatDraws.map(row =>
    [row.key, kitName(row.a), kitName(row.b), row.draws, row.slow])) : ''}

## Verification and exports

Five seeded starts were run both ways so each kit flew from each position and in each update order. In ${mirror.length} identical-fit controls the first physical side won ${mirrorFirst} and the second won ${mirrorSecond}. The rest drew. Elo fits the win/loss/draw records separately within each round robin, centered at 1,500 with a small pull toward that center. A draw contributes half a point. Equipment swaps are reported by win share against their matched control, because their baselines vary.

- [Hull rankings](hull-rankings.csv)
- [Equipment results by item, tier and baseline](equipment-results.csv)
- [Equipment upgrades within and above the hull tier](upgrade-results-by-hull-tier.csv)
- [All matchups and fitted equipment](matchups.csv)
- [Individual duel outcomes and remaining hull](duels.csv)
- [Every duel over five minutes](slow-duels.csv)
`;
await Promise.all([write('report.md', report), ...files.map(([file, data]) => write(file, data))]);
console.log(`${all.length} validated duels in ${scenarios.length} scenarios, ${slow} over five minutes, ${timedOut} timed draws, ${mutual} mutual draws`);
