import {readdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {deepStrictEqual} from 'node:assert';
import {createHash} from 'node:crypto';
import {transform} from 'esbuild';

import {bundleRuntime} from './bundle-runtime.mjs';
import {voiceTable} from '../../src/game/voiceTable.js';
import {expandClearance, expandProfile} from '../../src/game/hullTables.js';

function packClearance(mounts) {
    return mounts.map(samples => {
        const deltas = [];
        let last = 0, repeated = 0;
        for (const sample of samples) {
            const value = Math.round(sample * 1e6);
            if (value === last) {
                repeated++;
                continue;
            }
            if (repeated) deltas.push(0, repeated);
            deltas.push(value - last);
            last = value;
            repeated = 0;
        }
        if (repeated) deltas.push(0, repeated);
        return deltas;
    });
}

function packProfile({cells, edges, ...profile}) {
    const spans = [];
    for (const [x, y] of cells) {
        const end = spans.length - 1;
        if (spans[end - 2] === y && spans[end] === x - 1) spans[end] = x;
        else spans.push(y, x, x);
    }
    return {...profile, spans};
}

function packVoices(language, cues) {
    const speakers = [], lines = [], recordings = [];
    const speakerIds = new Map(), lineIds = new Map();
    function intern(ids, table, row) {
        const key = JSON.stringify(row);
        if (!ids.has(key)) ids.set(key, table.push(row) - 1);
        return ids.get(key);
    }
    // Keep source order for first-match dialogue and preserve the actual
    // filename even when several cue ids share a recording.
    for (const [id, cue] of Object.entries(cues)) {
        const dot = id.indexOf('.'), key = id.slice(dot + 1);
        const folder = 'assets/audio/voice/' + language + '/' + cue.speaker + '/';
        const clip = cue.file.slice(folder.length, -4);
        const line = clip === key ? [key, cue.text] : [key, cue.text, clip];
        recordings.push(
            intern(speakerIds, speakers, [id.slice(0, dot), cue.speaker, cue.context]),
            intern(lineIds, lines, line), cue.duration);
    }
    const data = JSON.stringify([language, speakers, lines, recordings]);
    const restored = voiceTable(...JSON.parse(data));
    deepStrictEqual(restored, cues);
    deepStrictEqual(Object.keys(restored), Object.keys(cues));
    return `import {voiceTable} from './voiceTable.js';\nexport const voiceManifest = voiceTable(...JSON.parse(${JSON.stringify(data)}));\n`;
}

// Serialize the large per-hull tables before bundling so individual hulls
// remain lazy. CSS and the two standalone scripts retain their original URLs.
export async function minifyRuntime(output) {
    const src = join(output, 'src');
    // The full displayed text is already required for radio and translation
    // matching. Verify the authoring digest here instead of shipping it too.
    for (const name of ['voiceManifest', 'voiceManifest-en']) {
        const {voiceManifest} = await import('../../src/game/'+name+'.js');
        const cues = {};
        for (const [id, {hash, ...cue}] of Object.entries(voiceManifest)) {
            if (createHash('sha256').update(cue.text).digest('hex') !== hash)
                throw Error('Voice wording mismatch: '+name+' '+id);
            cues[id] = cue;
        }
        await writeFile(join(src, 'game', name+'.js'), packVoices(name.endsWith('-en') ? 'en' : 'de', cues));
    }
    for (const name of ['shipProfiles', 'turretClearance', 'fleetTurretClearance']) {
        const module = await import('../../src/game/' + name + '.js');
        const [[symbol, table]] = Object.entries(module);
        const [pack, expand] = name === 'shipProfiles' ? [packProfile, expandProfile] : [packClearance, expandClearance];
        const records = {};
        for (const [id, hull] of Object.entries(table)) {
            const json = JSON.stringify(pack(hull));
            deepStrictEqual(expand(JSON.parse(json)), hull);
            records[id] = json;
        }
        await writeFile(join(src, 'game', name + '.js'),
            `import {hullTables, ${expand.name}} from './hullTables.js';\nexport const ${symbol} = hullTables(${JSON.stringify(records)}, ${expand.name});\n`);
    }
    for (const name of await readdir(src, {recursive:true})) {
        if (!/(?:\.css|\b(?:gameUpdates|modelImageWorker)\.js)$/.test(name)) continue;
        const path = join(src, name), css = name.endsWith('.css');
        const {code} = await transform(await readFile(path), {
            loader:css ? 'css' : 'js', format:'esm', target:'es2022', charset:'utf8',
            minifyWhitespace:true, minifySyntax:!css, minifyIdentifiers:!css,
            keepNames:true, sourcefile:name, legalComments:'inline',
        });
        await writeFile(path, code);
    }
    return bundleRuntime(output);
}
