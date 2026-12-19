// SQLite reserves quota and in-flight slots across every local CLI invocation.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {integer, output} from './common.mjs';

export const model = 'fish-audio/s3-pro:free';
export const endpoint = 'https://openrouter.ai/api/v1/audio/speech';
const timeout = 120_000;
const margin = 10, refreshEvery = 25, fallbackCap = 900;
const refreshNeeded = Symbol('refresh quota');

async function remoteRemaining(key) {
    try {
        const response = await fetch('https://openrouter.ai/api/v1/key', {
            method: 'GET', redirect: 'error', signal: AbortSignal.timeout(5000),
            headers: {Authorization: 'Bearer ' + key},
        });
        if (!response.ok) { await response.body?.cancel(); return null; }
        const {used, limit, remaining} = (await response.json()).data.free_model_daily_requests;
        if ([used, limit, remaining].every(n => Number.isSafeInteger(n) && n >= 0) && remaining <= limit) return remaining;
    } catch { /* Never log the response or error from the key endpoint. */ }
    return null;
}

export class Ledger {
    constructor(file = join(output, 'requests.sqlite'), options = {}) {
        const cap = options.cap ?? process.env.VOICE_DAILY_CAP;
        this.dailyCap = cap == null ? Infinity : integer(cap, 'daily cap', 1, 1000);
        this.runDay = options.runDay ?? process.env.VOICE_RUN_DAY;
        this.batch = options.batch ?? process.env.VOICE_BATCH ?? '';
        const batchCap = options.batchCap ?? process.env.VOICE_BATCH_CAP;
        this.batchCap = batchCap == null ? Infinity : integer(batchCap, 'batch cap', 1, 1000000);
        mkdirSync(dirname(file), {recursive: true});
        this.db = new DatabaseSync(file);
        this.db.exec(`PRAGMA busy_timeout=10000;
            CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, day TEXT NOT NULL, batch TEXT NOT NULL, lease INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS quota(id INTEGER PRIMARY KEY, revision INTEGER, lastId INTEGER, allowance INTEGER);
            INSERT OR IGNORE INTO quota VALUES(1,0,0,NULL);`);
    }
    snapshot(now = Date.now()) {
        return this.db.prepare(`SELECT revision, lastId, allowance,
            (SELECT coalesce(max(id),0) FROM requests) AS latest,
            (SELECT count(*) FROM requests WHERE lease>?) AS active FROM quota WHERE id=1`).get(now);
    }
    async refresh(key) {
        // Anchor before the GET. Even if a lease ends during the fetch, its
        // request might not yet be included in the server's count.
        const {revision, latest, active} = this.snapshot();
        const remaining = await remoteRemaining(key);
        const allowance = remaining == null ? null : Math.max(0, remaining - margin - active);
        // A slow response must not overwrite another process's newer snapshot.
        this.db.prepare('UPDATE quota SET revision=revision+1, lastId=?, allowance=? WHERE id=1 AND revision=?')
            .run(latest, allowance, revision);
        const remote = this.snapshot().allowance != null;
        if (remote !== this.remote) console.log(remote
            ? `Voice quota uses OpenRouter with ${margin} requests held back.`
            : `Voice quota uses the ${fallbackCap}-request UTC fallback.`);
        this.remote = remote;
    }
    capFor(allowance) {
        return allowance == null ? Math.min(fallbackCap, this.dailyCap) : this.dailyCap;
    }
    get cap() {
        const cap = this.capFor(this.snapshot().allowance);
        return Number.isFinite(cap) ? cap : null;
    }
    used(day=new Date().toISOString().slice(0,10)) {
        return this.db.prepare('SELECT count(*) AS n FROM requests WHERE day=?').get(day).n;
    }
    reserve(now = Date.now(), checkOnly = false) {
        const day = new Date(now).toISOString().slice(0, 10);
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const {revision, latest, lastId, allowance, active} = this.snapshot(now);
            const spent = latest - lastId;
            const cap = this.capFor(allowance);
            let blocked;
            if (this.runDay && day !== this.runDay) blocked = 'UTC daily voice request cap reached: production day ended';
            else if (revision && spent >= refreshEvery) {
                this.db.exec('COMMIT');
                return refreshNeeded;
            } else if (Number.isFinite(cap) && this.used(day) >= cap) blocked = 'UTC daily voice request cap reached for ' + day;
            else if (this.batch && Number.isFinite(this.batchCap) && this.batchUsed() >= this.batchCap) blocked = 'Voice batch request cap reached';
            else if (allowance != null && spent >= allowance) blocked = 'OpenRouter voice request cap reached';
            if (checkOnly) { this.db.exec('COMMIT'); return Boolean(blocked); }
            if (blocked) throw Error(blocked);
            const free = active < 4;
            const id = free && this.db.prepare('INSERT INTO requests(day,batch,lease) VALUES(?,?,?)').run(day, this.batch, now + timeout + 10000).lastInsertRowid;
            this.db.exec('COMMIT');
            return id || null;
        } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    }
    batchUsed() { return this.db.prepare('SELECT count(*) AS n FROM requests WHERE batch=?').get(this.batch).n; }
    release(id) { this.db.prepare('UPDATE requests SET lease=0 WHERE id=?').run(id); }
    close() { this.db.close(); }
}

export async function createClient(options = {}) {
    const key = (process.env.OPENROUTER_KEY_FILE
        ? await readFile(process.env.OPENROUTER_KEY_FILE, 'utf8') : process.env.OPENROUTER_API_KEY)?.trim();
    if (!key) throw Error('Set OPENROUTER_KEY_FILE or OPENROUTER_API_KEY');
    const ledger = options.ledger ?? new Ledger(options.file, options);
    let refreshing;
    async function request(checkOnly) {
        for (;;) {
            const result = ledger.reserve(Date.now(), checkOnly);
            if (result !== refreshNeeded) return result;
            await (refreshing ??= ledger.refresh(key).finally(() => { refreshing = null; }));
        }
    }
    try { await ledger.refresh(key); }
    catch (error) { if (!options.ledger) ledger.close(); throw error; }
    return {
        close: () => ledger.close(),
        full: () => request(true),
        async speech(input, reference) {
            const body = {model, input, response_format: 'mp3'};
            if (reference) {
                if (!reference.text?.trim()) throw Error('A reference transcript is required');
                const bytes = await readFile(reference.path);
                body.input_references = [{type: 'input_audio', input_audio: {data: bytes.toString('base64'), format: 'mp3'}, text: reference.text}];
            }
            for (let attempt = 0; ; attempt++) {
                let id;
                while (!(id = await request(false))) await delay(250);
                let backoff;
                try {
                    const response = await fetch(endpoint, {method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
                        headers: {Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
                    if (response.ok) {
                        if (!/^audio\/mpeg\b/i.test(response.headers.get('content-type') ?? '')) throw Error('TTS returned non-MP3 content');
                        const bytes = Buffer.from(await response.arrayBuffer());
                        if (!(bytes.toString('ascii', 0, 3) === 'ID3' || (bytes[0] === 255 && (bytes[1] & 224) === 224))) throw Error('Invalid MP3 response');
                        return bytes;
                    }
                    await response.body?.cancel();
                    if (![429, 502].includes(response.status) || attempt >= 4) throw Error('TTS request failed (HTTP ' + response.status + ')');
                    const retry = response.headers.get('retry-after');
                    const wait = retry && (/^\d+(?:\.\d+)?$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now());
                    backoff = Math.max(Number(wait) || 0, 1500 * 2 ** attempt + 500 * Math.random());
                } finally { ledger.release(id); }
                await (options.wait ?? delay)(backoff);
            }
        },
    };
}
