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
export class Ledger {
    constructor(file = join(output, 'requests.sqlite'), options = {}) {
        this.cap = integer(options.cap ?? process.env.VOICE_DAILY_CAP ?? 900, 'daily cap', 1, 900);
        this.runDay = options.runDay ?? process.env.VOICE_RUN_DAY;
        this.batch = options.batch ?? process.env.VOICE_BATCH ?? '';
        const batchCap = options.batchCap ?? process.env.VOICE_BATCH_CAP;
        this.batchCap = batchCap == null ? Infinity : integer(batchCap, 'batch cap', 1, 1000000);
        mkdirSync(dirname(file), {recursive: true});
        this.db = new DatabaseSync(file);
        this.db.exec('PRAGMA busy_timeout=10000; CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, day TEXT NOT NULL, batch TEXT NOT NULL, lease INTEGER NOT NULL);');
    }
    used(day=new Date().toISOString().slice(0,10)) {
        return this.db.prepare('SELECT count(*) AS n FROM requests WHERE day=?').get(day).n;
    }
    reserve(now = Date.now()) {
        const day = new Date(now).toISOString().slice(0, 10);
        if(this.runDay && day!==this.runDay)throw Error('UTC daily voice request cap reached: production day ended');
        this.db.exec('BEGIN IMMEDIATE');
        try {
            const count = (where, value) => this.db.prepare('SELECT count(*) AS n FROM requests WHERE ' + where).get(value).n;
            if (count('day = ?', day) >= this.cap) throw Error('UTC daily voice request cap reached for ' + day);
            if (this.batch && count('batch = ?', this.batch) >= this.batchCap) throw Error('Voice batch request cap reached');
            const free = count('lease > ?', now) < 4;
            const id = free && this.db.prepare('INSERT INTO requests(day,batch,lease) VALUES(?,?,?)').run(day, this.batch, now + timeout + 10000).lastInsertRowid;
            this.db.exec('COMMIT');
            return id || null;
        } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    }
    release(id) { this.db.prepare('UPDATE requests SET lease=0 WHERE id=?').run(id); }
    close() { this.db.close(); }
}

export async function createClient(options = {}) {
    const key = (process.env.OPENROUTER_KEY_FILE
        ? await readFile(process.env.OPENROUTER_KEY_FILE, 'utf8') : process.env.OPENROUTER_API_KEY)?.trim();
    if (!key) throw Error('Set OPENROUTER_KEY_FILE or OPENROUTER_API_KEY');
    const ledger = new Ledger(options.file, options);
    return {
        close: () => ledger.close(),
        async speech(input, reference) {
            const body = {model, input, response_format: 'mp3'};
            if (reference) {
                if (!reference.text?.trim()) throw Error('A reference transcript is required');
                const bytes = await readFile(reference.path);
                body.input_references = [{type: 'input_audio', input_audio: {data: bytes.toString('base64'), format: 'mp3'}, text: reference.text}];
            }
            for (let attempt = 0; ; attempt++) {
                let id;
                while (!(id = ledger.reserve())) await delay(250);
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
