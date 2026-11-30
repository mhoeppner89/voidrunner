import assert from 'node:assert/strict';
import { mkdir, open, readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { makePlan } from './combat-score-plan.mjs';

const directory = process.env.VR_SCORE_OUT ?? 'output/combat-scores';
const phase = process.argv.includes('--final-check') ? 'final-check' : process.argv.includes('--validation') ? 'validation' : 'training';
const plan = await makePlan();
await mkdir(directory, { recursive: true });
const file = join(directory, 'plan.json');
const proposed = JSON.stringify(plan, null, 2);
const existing = await readOptional(file);
if (existing) assert.equal(existing, proposed, 'The saved plan uses a different fixture or game definition');
else await writeFile(file, proposed);

const byId = new Map(plan.kits.map(row => [row.id, row]));
const evaluation = phase === 'training' ? null : JSON.parse(await readFile(join(directory, `${phase}-plan.json`), 'utf8'));
if (evaluation) assert.equal(evaluation.fingerprint, plan.fingerprint, 'The validation plan belongs to a different experiment');
const cases = evaluation?.cases ?? plan.cases;
const seeds = evaluation?.seeds ?? (evaluation ? plan.validationSeeds : plan.seeds);
const logName = join(directory, `${phase}.ndjson`);
const completed = new Set((await readOptional(logName)).trim().split('\n').filter(Boolean).map(line => JSON.parse(line).key));
const queue = cases.filter(row => !completed.has(row.key));
const count = Math.min(queue.length, Math.max(1, Number(process.env.VR_SCORE_WORKERS) || Math.min(10, availableParallelism())));
const ledger = await open(logName, 'a');
const start = performance.now();
let next = 0;
let finished = 0;
let failed;
console.log(`${phase}: ${cases.length} matchups × ${seeds.length * 2} bouts; ${plan.kits.length} fitted hulls; ${completed.size} already done; ${count} workers`);

async function readOptional(path) {
    try { return await readFile(path, 'utf8'); }
    catch (error) { if (error.code === 'ENOENT') return ''; throw error; }
}

async function run() {
    const thread = new Worker(new URL('./veteran-duel-worker.mjs', import.meta.url));
    try {
        while (!failed && next < queue.length) {
            const { key, a, b } = queue[next++];
            const reply = await new Promise((resolve, reject) => {
                const onError = error => { thread.off('message', onMessage); reject(error); };
                const onMessage = message => { thread.off('error', onError); resolve(message); };
                thread.once('error', onError);
                thread.once('message', onMessage);
                thread.postMessage({ key, a: byId.get(a), b: byId.get(b), seconds: plan.seconds, seeds });
            });
            assert.equal(reply.error, undefined, reply.error);
            assert.equal(reply.key, key);
            assert.equal(reply.results.length, seeds.length * 2);
            await ledger.appendFile(JSON.stringify({ key, results: reply.results }) + '\n');
            finished++;
            if (finished % 20 === 0 || finished === queue.length) {
                const elapsed = ((performance.now() - start) / 1000).toFixed(0);
                console.log(`${completed.size + finished}/${cases.length} matchups in ${elapsed}s`);
            }
        }
    } catch (error) {
        failed = error;
        throw error;
    } finally {
        await thread.terminate();
    }
}

const result = await Promise.allSettled(Array.from({ length: count }, run));
await ledger.close();
for (const entry of result) if (entry.status === 'rejected') throw entry.reason;
assert.equal(completed.size + finished, cases.length);
console.log(`${phase} complete`);
