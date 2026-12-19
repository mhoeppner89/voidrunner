import {join} from 'node:path';
import {readFile} from 'node:fs/promises';
import {atomic, author, digest, optionalJson, readJson, run, slug, writeJson} from './common.mjs';
import legacyPicks from '../../authoring/voice/legacy-picks.json' with {type:'json'};

export {legacyPicks};

export async function reference(speaker, register) {
    const stem = join(author, 'refs', slug(speaker) + '-' + slug(register));
    const meta = await readJson(stem + '.json');
    const path = stem + '.mp3';
    if (!meta.text?.trim() || meta.sha256 !== digest(await readFile(path))) throw Error('Reference and transcript do not match: ' + stem);
    return {path, ...meta};
}

// Older pairs predate pickSha256. Their take and chosenCandidate may describe
// a hand edit, so use the original casting selection, never the build recipe.
export async function lockedPick(stem, pickSha256) {
    const meta = await optionalJson(stem + '.json');
    const bytes = await readFile(stem + '.mp3').catch(error => {
        if (error.code !== 'ENOENT') throw error;
    });
    if (!meta && !bytes) return false;
    if (!meta?.text?.trim() || !bytes || digest(bytes) !== meta.sha256)
        throw Error('Incomplete or damaged locked reference: ' + stem);
    const original = meta.pickSha256 ?? legacyPicks[meta.speaker];
    if (!original) throw Error('Unknown audition for locked reference: ' + stem);
    return original === pickSha256;
}

export async function publishReference(stem, clip, metadata, qa) {
    const {hasReferenceWindow} = await qa.check({path:clip.path, referenceOnly:true});
    if (!hasReferenceWindow)
        throw Error('Production reference needs two seconds of speech: ' + stem + ' from ' + clip.path);
    const bytes = await readFile(clip.path);
    const duration = Number((await run('ffprobe', ['-v','error','-show_entries','format=duration','-of','csv=p=0',clip.path])).stdout);
    await atomic(stem + '.mp3', bytes);
    await writeJson(stem + '.json', {...metadata, text:clip.text, sha256:digest(bytes), duration});
}
