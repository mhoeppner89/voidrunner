// Only the shipping modules change. The baker, source checkout and offline
// tools still consume the original synchronous data. Civilian imports keep
// their individual payloads so a traffic roll only downloads that hull.
import {mkdir, readdir, writeFile} from 'node:fs/promises';
import {join, relative, dirname} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {gzipDelivery} from './gzip-delivery.mjs';
import {deepStrictEqual} from 'node:assert';
import {SHIP_COLLISION_DATA} from '../../src/game/shipCollisionData.js';
import {GRAVEYARD_COLLISION_PROFILES} from '../../src/game/graveyardCollisionProfiles.js';
import {unpackWreckProfiles} from '../../src/game/unpackWreckProfiles.js';
import {COLLISION_MAGIC, unpackShipColliders} from '../../src/game/packedColliders.js';

function compressArchive(chunks) {
    const header = Buffer.alloc(4);
    header.writeUInt32LE(COLLISION_MAGIC);
    return gzipDelivery(Buffer.concat([header, ...chunks]));
}

// Keep each byte of a coordinate delta beside bytes of the same significance.
// High bytes usually change slowly. Separate tables keep ship, box and triangle
// patterns inside deflate's 32 KiB history instead of displacing one another.
function coordinateTables() {
    const planes = [[],[],[],[]];
    return {
        store(values) {
            const offset = planes[0].length;
            let previous = 0;
            for (const value of values) {
                const delta = value - previous;
                const word = (delta << 1) ^ (delta >> 31);
                for (let i=0;i<4;i++) planes[i].push((word >>> (8*i)) & 255);
                previous = value;
            }
            return [offset, planes[0].length - offset];
        },
        bytes() {
            const header = Buffer.alloc(4);
            header.writeUInt32LE(planes[0].length);
            return Buffer.concat([header,...planes.map(p=>Buffer.from(p))]);
        },
    };
}

function packReferences(words, values, deltas = false) {
    const offset = words.length;
    let previous = 0;
    for (const value of values) {
        const delta = deltas ? value : value - previous;
        let word = ((delta << 1) ^ (delta >> 31)) >>> 0;
        while (word >= 128) {
            words.push(128 | (word & 127));
            word >>>= 7;
        }
        words.push(word);
        previous = value;
    }
    return offset;
}

function packProfiles(profiles) {
    const tables = coordinateTables(), references = [], triangles = [], boxesByHull = [];
    let cellBytes = 0;
    function packVertices(profile) {
        const bytes = Buffer.from(profile.vertices, 'base64');
        const bits = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
        const axes = [];
        for (let axis = 0; axis < 3; axis++) {
            // Bilateral hulls reuse magnitudes. Store the sign bit on each
            // reference so mirrored vertices and negative zero round-trip.
            const dictionary = new Map(), ids = [];
            for (let i = axis; i < bits.length; i += 3) {
                const magnitude = bits[i] & 0x7fffffff;
                if (!dictionary.has(magnitude)) dictionary.set(magnitude, dictionary.size);
                ids.push(dictionary.get(magnitude)*2 + (bits[i] >>> 31));
            }
            axes.push([...tables.store(dictionary.keys()), packReferences(references, ids)]);
        }
        return [axes, bits.length / 3];
    }
    function packBoxes({boxes,min,max,grid}) {
        // The baker merged occupied grid cells into boxes. Store the integer
        // origins and widths in separate planes. Long runs of width 1 and
        // repeated layers compress much better than float dictionaries.
        const bytes = Buffer.from(boxes, 'base64');
        const bounds = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
        const cells = Buffer.alloc(bounds.length), count = bounds.length / 6;
        for (let axis = 0; axis < 3; axis++) {
            const step = (max[axis] - min[axis]) / grid[axis];
            for (let i = 0; i < count; i++) {
                const start = Math.round((bounds[6*i+axis] - min[axis]) / step);
                const end = Math.round((bounds[6*i+axis+3] - min[axis]) / step);
                if (!(start >= 0 && end > start && end <= 255)) throw Error('Invalid collision grid');
                cells[axis*count+i] = start;
                cells[(axis+3)*count+i] = end-start;
            }
        }
        boxesByHull.push(cells);
        cellBytes += cells.length;
        return [cellBytes - cells.length, count];
    }
    function pack(profile) {
        const result = {...profile, vertices:packVertices(profile), boxes:packBoxes(profile)};
        const indices = Buffer.from(profile.indices, 'base64');
        const Index = profile.indexBytes === 2 ? Uint16Array : Uint32Array;
        const values = new Index(indices.buffer, indices.byteOffset, indices.length / profile.indexBytes);
        result.indices = [packReferences(triangles, values), values.length];
        if (profile.parts) result.parts = Object.fromEntries(Object.entries(profile.parts).map(([id, part]) => [id, pack(part)]));
        return result;
    }
    const metadata = Object.fromEntries(Object.entries(profiles).map(([id, profile]) => [id, pack(profile)]));
    function setOffsets(profile) {
        profile.indices[0] += references.length;
        profile.boxes[0] += references.length + triangles.length;
        for (const part of Object.values(profile.parts ?? {})) setOffsets(part);
    }
    for (const profile of Object.values(metadata)) setOffsets(profile);
    const compressed = compressArchive([tables.bytes(), Buffer.from(references), Buffer.from(triangles), ...boxesByHull]);
    const raw = gunzipSync(compressed).subarray(4);
    const decoded = unpackShipColliders(raw, structuredClone(metadata));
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
    const tables = coordinateTables(), codes = [], escapes = [];
    // An order usually introduces the next consecutive entry or reuses
    // a recent corner. Use the same stream for the coordinate references.
    function packOrder(indices) {
        const offset = codes.length, jumps = [];
        let next = 0;
        for (let i = 0; i < indices.length; i++) {
            if (indices[i] === next) {
                codes.push(1);
                next++;
                continue;
            }
            let code = 0;
            for (let back = 1; back <= Math.min(i,16); back++) {
                const delta = indices[i]-indices[i-back];
                if (Math.abs(delta) > 1) continue;
                code = 3*(back-1) + 2 + ((delta << 1) ^ (delta >> 31));
                break;
            }
            codes.push(code);
            if (!code) jumps.push(indices[i] - (indices[i-1] ?? 0));
        }
        return [offset,packReferences(escapes,jumps,true)];
    }
    function packAxis(vertices,axis) {
        const dictionary = new Map(), ids = [];
        for (let i=axis;i<vertices.length;i+=3) {
            const value = Math.round(vertices[i]*1e6);
            if (!dictionary.has(value)) dictionary.set(value,dictionary.size);
            ids.push(dictionary.get(value));
        }
        return [...tables.store(dictionary.keys()),packOrder(ids)];
    }
    const metadata = {};
    for (const [id, sections] of Object.entries(GRAVEYARD_COLLISION_PROFILES)) {
        metadata[id] = sections.map(({vertices, indices, ...part}) => ({
            ...part, vertexCount:vertices.length / 3, indexCount:indices.length, order:packOrder(indices),
            axes:[0,1,2].map(axis => packAxis(vertices,axis)),
        }));
    }
    for (const sections of Object.values(metadata)) for (const section of sections) {
        section.order[1] += codes.length;
        for (const axis of section.axes) axis[2][1] += codes.length;
    }
    const compressed = compressArchive([tables.bytes(),Buffer.from(codes),Buffer.from(escapes)]);
    const raw = gunzipSync(compressed).subarray(4);
    deepStrictEqual(unpackWreckProfiles(structuredClone(metadata), raw), GRAVEYARD_COLLISION_PROFILES);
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
