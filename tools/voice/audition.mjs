import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {atomic, author, digest, integer, lockJob, optionalJson, output, pooled, readJson, slug, writeJson} from './common.mjs';
import {createClient, model} from './client.mjs';
import {qaWorker} from './qa.mjs';

const {values, positionals} = parseArgs({allowPositionals:true, options:{takes:{type:'string', default:'6'}, urgent:{type:'string', default:'3'}, batch:{type:'string'}, 'batch-cap':{type:'string'}}});
const cast = await readJson(join(author, 'casting.json'));
if (!positionals.length) throw Error('Specify one or more speaker IDs');
const jobs = [];
for (const speaker of new Set(positionals)) {
    const actor = cast[slug(speaker)];
    if (!actor) throw Error('No casting entry for ' + speaker);
    for (const [register, line, count] of [[actor.auditionRegister ?? 'calm', actor.audition, values.takes], ['urgent', actor.urgent, values.urgent]]) {
        if (!line) continue;
        const input = actor.description + (register === 'urgent' ? ' [urgent, tense] ' : ' ') + line;
        for (let n = 1; n <= integer(count, 'takes', 0, 100); n++) {
            const name = (register === 'urgent' ? 'urgent-' : '') + 'take-' + n;
            const path = join(output, 'auditions', speaker, name + '.mp3');
            jobs.push({speaker, language:actor.language ?? "en", register, name, input, text:line, path, hash:digest(model + '\n' + input)});
        }
    }
}
async function synthesize() {
    let client;
    try {
        await pooled(jobs, async job => {
            const saved = await optionalJson(job.path + '.json');
            if (saved?.hash === job.hash) {
                const bytes = await readFile(job.path).catch(error => { if (error.code !== 'ENOENT') throw error; });
                if (bytes) {
                    if (saved.sha256 && saved.sha256 !== digest(bytes)) throw Error('Damaged audition: ' + job.path);
                    if (!saved.sha256) await writeJson(job.path + '.json', {...saved, sha256:digest(bytes)});
                    return;
                }
            }
            if (saved && saved.hash !== job.hash) throw Error('Casting changed. Archive prior takes before replacing ' + job.path);
            client ??= createClient({batch:values.batch, batchCap:values['batch-cap']});
            const bytes = await (await client).speech(job.input);
            await atomic(job.path, bytes);
            await writeJson(job.path + '.json', {hash:job.hash, sha256:digest(bytes), text:job.text, register:job.register});
            console.log(job.speaker, job.name);
        });
    } finally { if (client) (await client).close(); }
}

async function scoreAuditions() {
    const qa = qaWorker();
    try {
        for (const speaker of new Set(positionals)) {
            const takes = jobs.filter(j => j.speaker === speaker);
            const calm = takes.filter(j => j.register === 'calm');
            const manifest = [];
            for (const job of takes) {
                const peers = (calm.length ? calm : takes).filter(j => j !== job);
                const result = await qa.check({...job, language:job.language, references:peers.map(p => p.path)});
                const scores = Object.values(result.scores);
                manifest.push({file:job.name + '.mp3', register:job.register, text:job.text, transcript:result.transcript, edits:result.edits,
                    similarity:scores.length ? scores.reduce((s,n) => s+n,0)/scores.length : null});
            }
            await writeJson(join(output, 'auditions', speaker, 'index.json'), manifest);
        }
    } finally { await qa.close(); }
}

const unlock = [];
try {
    for (const speaker of [...new Set(positionals)].sort()) unlock.push(await lockJob('audition-' + speaker));
    await synthesize();
    await scoreAuditions();
} finally { for (const release of unlock) release(); }
