import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {output} from './common.mjs';

export function qaWorker() {
    const local = join(output, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
    const child = spawn(process.env.VOICE_PYTHON || (existsSync(local) ? local : 'python3'), [fileURLToPath(new URL('qa.py', import.meta.url))], {stdio:['pipe','pipe','inherit']});
    const lines = createInterface({input: child.stdout})[Symbol.asyncIterator]();
    const done = once(child, 'close').then(([code]) => { if (code !== 0) throw Error('Voice QA exited with code ' + code); });
    done.catch(() => {}); // Surfaced by check/close after stdout ends.
    child.stdin.on('error', () => {});
    return {
        async check(job) {
            child.stdin.write(JSON.stringify(job) + '\n');
            const {value, done: ended} = await lines.next();
            if (ended) { await done; throw Error('QA returned no result'); }
            return JSON.parse(value);
        },
        async close() { child.stdin.end(); await done; },
    };
}
