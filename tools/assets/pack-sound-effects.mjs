import {mkdir,readFile,unlink,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {ESSENTIAL_FLIGHT_IDS,SOUNDS} from '../../src/game/soundBank.js';

// Keep the first flight and UI groups independent. No decoding, transcoding
// or padding: each part is the complete, unchanged MP3 passed to Web Audio.
export async function packSoundEffects(output) {
    const root = join(output, 'assets/audio');
    await mkdir(join(root, 'banks'), {recursive:true});
    const index = {};
    async function pack(clips) {
        if (clips.length < 2) return;
        const data = Buffer.concat(clips.map(c=>c.bytes));
        const file = 'banks/'+createHash('sha256').update(data).digest('hex')+'.bin';
        await writeFile(join(root,file), data);
        let offset = 0;
        for (const {path,bytes} of clips) {
            index[path] = [file,offset,offset+bytes.length,clips.length];
            offset += bytes.length;
            await unlink(join(root,path));
        }
    }
    const ui = Object.values(SOUNDS).filter(s=>s.group==='ui').flatMap(s=>s.files);
    const first = ESSENTIAL_FLIGHT_IDS.map(id=>SOUNDS[id].files[0]);
    for (const files of [ui,first]) {
        let clips = [], size = 0;
        for (const path of new Set(files)) {
            if (!path.startsWith('fx/')) continue;
            const bytes = await readFile(join(root,path));
            if (bytes.length > 32*1024) continue;
            if (size+bytes.length > 96*1024) {
                await pack(clips);
                clips = [];
                size = 0;
            }
            clips.push({path,bytes});
            size += bytes.length;
        }
        await pack(clips);
    }
    const path = join(output,'src/game/soundBank.js');
    const source = await readFile(path,'utf8');
    if (!source.includes('PACKED_CLIPS = {}')) throw Error('Missing audio pack index');
    await writeFile(path, source.replace('PACKED_CLIPS = {}','PACKED_CLIPS = '+JSON.stringify(index)));
    return index;
}
