import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {author, digest, readJson, slug} from './common.mjs';

export async function reference(speaker, register) {
    const stem = join(author, 'refs', slug(speaker) + '-' + slug(register));
    const meta = await readJson(stem + '.json');
    const path = stem + '.mp3';
    if (!meta.text?.trim() || meta.sha256 !== digest(await readFile(path))) throw Error('Reference and transcript do not match: ' + stem);
    return {path, ...meta};
}
