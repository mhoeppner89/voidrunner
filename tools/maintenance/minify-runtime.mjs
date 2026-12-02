import {readdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {deepStrictEqual} from 'node:assert';
import {transform} from 'esbuild';

// Transform each file in place. Module URLs, import maps, dynamic imports and
// import.meta.url all continue to resolve from the original directory.
export async function minifyRuntime(output) {
    const src = join(output, 'src');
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
        if (!/\.(js|css)$/.test(name)) continue;
        const path = join(src, name), css = name.endsWith('.css');
        const {code} = await transform(await readFile(path), {
            loader:css ? 'css' : 'js', format:'esm', target:'es2022', charset:'utf8',
            minifyWhitespace:true, minifySyntax:!css, minifyIdentifiers:!css,
            keepNames:true, sourcefile:name, legalComments:'inline',
        });
        await writeFile(path, code);
    }
}
