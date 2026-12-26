// Only the shipping modules change. The baker, source checkout and offline
// tools still consume the original synchronous data. Civilian imports keep
// their individual payloads so a traffic roll only downloads that hull.
import {mkdir, readdir, writeFile} from 'node:fs/promises';
import {join, relative, dirname} from 'node:path';
import {gzipSync, gunzipSync} from 'node:zlib';
import {deepStrictEqual} from 'node:assert';
import {SHIP_COLLISION_DATA} from '../../src/game/shipCollisionData.js';
import {GRAVEYARD_COLLISION_PROFILES} from '../../src/game/graveyardCollisionProfiles.js';
import {unpackWreckProfiles} from '../../src/game/unpackWreckProfiles.js';
import {COLLISION_MAGIC, unpackShipColliders} from '../../src/game/packedColliders.js';

function compressArchive(chunks) {
    const header = Buffer.alloc(4);
    header.writeUInt32LE(COLLISION_MAGIC);
    return gzipSync(Buffer.concat([header, ...chunks]), {level:9});
}

function packProfiles(profiles) {
    const chunks = [];
    let length = 0;
    function append(bytes) {
        const padding = (4 - length % 4) % 4;
        chunks.push(Buffer.alloc(padding), bytes);
        length += padding + bytes.length;
        return length - bytes.length;
    }
    function packReferences(values) {
        const words = [];
        for (let i=0;i<values.length;i++) {
            const delta = values[i] - (values[i-1] ?? 0);
            let word = ((delta << 1) ^ (delta >> 31)) >>> 0;
            while (word >= 128) {
                words.push(128 | (word & 127));
                word >>>= 7;
            }
            words.push(word);
        }
        return append(Buffer.from(words));
    }
    function pack(profile) {
        const result = {...profile};
        for (const [key, stride] of [['vertices', 3], ['boxes', 6]]) {
            const bytes = Buffer.from(profile[key], 'base64');
            const bits = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
            const axes = [];
            for (let axis = 0; axis < stride; axis++) {
                // Box coordinates cluster along planes. Sort those bit
                // patterns, but keep vertex dictionaries in traversal order.
                const dictionary = new Map(), references = [];
                for (let i = axis; i < bits.length; i += stride)
                    if (!dictionary.has(bits[i])) dictionary.set(bits[i], dictionary.size);
                const values = Uint32Array.from(dictionary.keys());
                if (key === 'boxes') {
                    values.sort();
                    values.forEach((value,i) => dictionary.set(value,i));
                }
                for (let i = axis; i < bits.length; i += stride) references.push(dictionary.get(bits[i]));
                axes.push([packReferences(values), values.length, packReferences(references)]);
            }
            result[key] = [axes, bits.length / stride];
        }
        const indices = Buffer.from(profile.indices, 'base64');
        const Index = profile.indexBytes === 2 ? Uint16Array : Uint32Array;
        const values = new Index(indices.buffer, indices.byteOffset, indices.length / profile.indexBytes);
        result.indices = [packReferences(values), values.length];
        if (profile.parts) result.parts = Object.fromEntries(Object.entries(profile.parts).map(([id, part]) => [id, pack(part)]));
        return result;
    }
    const metadata = Object.fromEntries(Object.entries(profiles).map(([id, profile]) => [id, pack(profile)]));
    const compressed = compressArchive(chunks);
    const raw = gunzipSync(compressed).subarray(4);
    const decoded = unpackShipColliders(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), structuredClone(metadata));
    function compare(original, restored) {
        for (const key of ['vertices', 'indices', 'boxes']) {
            const view = restored[key];
            deepStrictEqual(Buffer.from(view.buffer, view.byteOffset, view.byteLength), Buffer.from(original[key], 'base64'));
        }
        for (const [id, part] of Object.entries(original.parts ?? {})) compare(part, restored.parts[id]);
    }
    for (const [id, profile] of Object.entries(profiles)) compare(profile, decoded[id]);
    return {metadata, compressed};
}

async function packWreckProfiles(game, dir) {
    const chunks = [];
    let length = 0;
    function encode(array, start, stride, scale) {
        const bytes = [];
        let previous = 0;
        for (let i = start; i < array.length; i += stride) {
            const value = Math.round(array[i] * scale);
            const delta = value - previous;
            let word = ((delta << 1) ^ (delta >> 31)) >>> 0;
            while (word >= 128) {
                bytes.push(128 | (word & 127));
                word >>>= 7;
            }
            bytes.push(word);
            previous = value;
        }
        chunks.push(Buffer.from(bytes));
        length += bytes.length;
        return [length - bytes.length, bytes.length];
    }
    const metadata = {};
    for (const [id, sections] of Object.entries(GRAVEYARD_COLLISION_PROFILES)) {
        metadata[id] = sections.map(({vertices, indices, ...part}) => ({
            ...part, vertexCount:vertices.length / 3, indexCount:indices.length,
            axes:[0,1,2].map(axis => encode(vertices, axis, 3, 1e6)),
            order:encode(indices, 0, 1, 1),
        }));
    }
    const compressed = compressArchive(chunks);
    const raw = gunzipSync(compressed).subarray(4);
    deepStrictEqual(unpackWreckProfiles(structuredClone(metadata),
        raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)), GRAVEYARD_COLLISION_PROFILES);
    await writeFile(join(dir, 'wrecks.bin.gz'), compressed);
    await writeFile(join(game, 'graveyardCollisionProfiles.js'),
        `import {loadCollisionBuffer} from './packedColliders.js';\n` +
        `import {unpackWreckProfiles} from './unpackWreckProfiles.js';\n` +
        `const buffer = await loadCollisionBuffer(new URL('../../assets/collision/wrecks.bin.gz', import.meta.url));\n` +
        `export const GRAVEYARD_COLLISION_PROFILES = unpackWreckProfiles(${JSON.stringify(metadata)}, buffer);\n`);
}

export async function packColliders(output) {
    const game = join(output, 'src/game'), dir = join(output, 'assets/collision');
    await mkdir(dir, {recursive:true});
    async function publish(module, name, profiles, isCivilian) {
        const {metadata, compressed} = packProfiles(profiles);
        const binary = join(dir, name + '.bin.gz');
        await writeFile(binary, compressed);
        const fromModule = file => relative(dirname(module), file).split('\\').join('/');
        const loader = fromModule(join(game, 'packedColliders.js'));
        const url = fromModule(binary);
        const moduleText = `import {loadShipColliders} from '${loader.startsWith('.') ? loader : './'+loader}';\n`
            + `const profiles = await loadShipColliders(new URL('${url}',import.meta.url),${JSON.stringify(metadata)});\n`
            + (isCivilian ? 'export default profiles.hull;\n' : 'export {profiles as SHIP_COLLISION_DATA};\n');
        await writeFile(module, moduleText);
    }
    await packWreckProfiles(game, dir);
    await publish(join(game, 'shipCollisionData.js'), 'fleet', SHIP_COLLISION_DATA, false);
    for (const file of await readdir(join(game, 'civilianColliders'))) {
        if (!file.endsWith('.js')) continue;
        const {default:hull} = await import('../../src/game/civilianColliders/' + file);
        await publish(join(game, 'civilianColliders', file), file.slice(0, -3), {hull}, true);
    }
}
