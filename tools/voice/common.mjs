import {parseArgs} from 'node:util';
import {createHash, randomUUID} from 'node:crypto';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {mkdir, readFile, rename, writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

export const root = fileURLToPath(new URL('../..', import.meta.url));
export const author = resolve(root, 'authoring/voice');
export const output = resolve(root, 'output/voice');
export const digest = value => createHash('sha256').update(value).digest('hex');
export const isMain = url => process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === url;
export const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
export async function optionalJson(path) {
    try { return await readJson(path); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
}
export async function atomic(path, content) {
    await mkdir(dirname(path), {recursive: true});
    const tmp = path + '.' + randomUUID() + '.tmp';
    await writeFile(tmp, content);
    await rename(tmp, path);
}
export const writeJson = (file, value) => atomic(file, JSON.stringify(value, null, 2) + '\n');
export const run = promisify(execFile);
export function slug(value) {
    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(value)) throw Error('Invalid voice or line ID: ' + value);
    return value;
}
export function integer(value, name, min, max) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) throw Error(`${name} must be ${min}–${max}`);
    return n;
}
export async function pooled(items, job, limit = 4) {
    const queue = items.values();
    let failure;
    await Promise.all(Array.from({length: limit}, async () => {
        for (const item of queue) {
            if (failure) return;
            try { await job(item); } catch (error) { failure ??= error; return; }
        }
    }));
    if (failure) throw failure;
}

// An OS-backed lock is released on process exit, including after a crash.
// This also keeps two writers from consuming quota for the same unfinished take.
export async function lockJob(name) {
    const {DatabaseSync} = await import('node:sqlite');
    const folder = resolve(output, 'locks');
    await mkdir(folder, {recursive:true});
    const db = new DatabaseSync(resolve(folder, slug(name) + '.sqlite'));
    try { db.exec('BEGIN EXCLUSIVE'); }
    catch (error) { db.close(); throw Error('Another voice job holds ' + name, {cause:error}); }
    return () => db.close();
}

// Keep existing German reports and mastered-take checksums across upgrades.
export const reportPath = (name,language) => resolve(output,name+(language==='de'?'':'-'+language)+'.json');
export const referenceSpeaker = (actor,language) => actor+(language==='de'?'-de':'');

export function voiceArgs(flags) {
    const options=Object.fromEntries(flags.map(flag=>[flag,{type:'boolean'}]));
    const {values,positionals}=parseArgs({options:{...options,language:{type:'string'}},allowPositionals:true});
    if(!['de','en',undefined].includes(values.language))throw Error('Select en or de');
    return {...values,positionals};
}

export async function readApprovals(path=resolve(author,'approvals.json')) {
    const data=await optionalJson(path)??{};
    if(data.de || data.en)return {de:{},en:{},...data};
    // Older production checkouts keyed the German listener decisions by cue alone.
    const approvals={de:{},en:{}};
    for(const [id,entry] of Object.entries(data))approvals[entry.language][id]=entry;
    return approvals;
}
