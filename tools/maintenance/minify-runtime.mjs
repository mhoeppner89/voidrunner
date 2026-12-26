import {readdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {deepStrictEqual} from 'node:assert';
import {createHash} from 'node:crypto';
import {transform} from 'esbuild';

import {bundleRuntime} from './bundle-runtime.mjs';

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
        await writeFile(join(src, 'game', name+'.js'),
            `export const voiceManifest = JSON.parse(${JSON.stringify(JSON.stringify(cues))});\n`);
    }
    for (const name of ['shipProfiles', 'turretClearance', 'fleetTurretClearance']) {
        const module = await import('../../src/game/' + name + '.js');
        const [[symbol, table]] = Object.entries(module);
        const records = {};
        for (const [id, hull] of Object.entries(table)) {
            const json = JSON.stringify(hull);
            deepStrictEqual(JSON.parse(json), hull);
            records[id] = json;
        }
        await writeFile(join(src, 'game', name + '.js'),
            `import {hullTables} from './hullTables.js';\nexport const ${symbol} = hullTables(${JSON.stringify(records)});\n`);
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
