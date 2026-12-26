import {copyFile, mkdir, readFile} from 'node:fs/promises';
import {dirname, join, relative} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {isDeepStrictEqual} from 'node:util';
import {MeshoptDecoder} from 'meshoptimizer';
import {GRAVEYARD_MODEL_WRECKS} from '../../src/game/graveyardLayout.js';
import {packModelDelivery} from './pack-model-delivery.mjs';

const wreckFiles = new Set(GRAVEYARD_MODEL_WRECKS.map(wreck => wreck.file));
const ext = 'EXT_meshopt_compression';

export async function packWrecks(destination) {
    await mkdir(join(destination, 'assets/models/wrecks'), {recursive:true});
    const selection = [];
    for (const file of wreckFiles) {
        await copyFile(file, join(destination, file));
        selection.push(relative('assets/models', file).split('\\').join('/'));
    }
    await packModelDelivery(destination, {selection});
}

function parse(data) {
    const end = 20 + data.readUInt32LE(12);
    const {bufferViews, buffers, extensionsUsed, extensionsRequired, ...scene} = JSON.parse(data.toString('utf8', 20, end));
    return {scene, bufferViews, buffers, bin:data.subarray(end + 8)};
}

const slice = (bytes, view) => bytes.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);

// Verify every original image and geometry byte, even when the shipping GLB
// addresses a shared map or a compressed buffer. Count each dependency once.
export async function verifyWrecks(destination, shared = new Set()) {
    await MeshoptDecoder.ready;
    let total = 0;
    for (const file of wreckFiles) {
        const packed = await readFile(join(destination, file + '.gz'));
        const original = parse(await readFile(file));
        const raw = gunzipSync(packed);
        const mismatch = () => { throw Error('Wreck delivery mismatch: ' + file); };
        if (raw.toString('ascii', 0, 4) !== 'glTF') mismatch();
        const delivery = parse(raw);
        total += packed.length;
        const external = async uri => {
            const key = join(dirname(file), uri).split('\\').join('/');
            const bytes = await readFile(join(destination, key));
            if (!shared.has(key)) total += bytes.length;
            shared.add(key);
            return key.endsWith('.gz') ? gunzipSync(bytes) : bytes;
        };
        const sources = [delivery.bin], images = new Map();
        for (const [i, buffer] of delivery.buffers.entries()) {
            if (buffer.uri) sources[i] = await external(buffer.uri);
        }
        for (const [i, image] of delivery.scene.images.entries()) {
            if (!image.uri) continue;
            image.bufferView = original.scene.images[i].bufferView;
            images.set(image.bufferView, await external(image.uri));
            delete image.uri;
        }
        if (!isDeepStrictEqual(original.scene, delivery.scene) ||
            original.bufferViews.length !== delivery.bufferViews.length) mismatch();
        for (const [i, view] of delivery.bufferViews.entries()) {
            const expected = original.bufferViews[i], compressed = view.extensions?.[ext];
            if (view.target !== expected.target || view.byteStride !== expected.byteStride) mismatch();
            let bytes = images.get(i) ?? slice(delivery.bin, view);
            if (compressed) {
                bytes = Buffer.alloc(view.byteLength);
                MeshoptDecoder.decodeGltfBuffer(bytes, compressed.count, compressed.byteStride,
                    slice(sources[compressed.buffer], compressed), compressed.mode);
            }
            if (!slice(original.bin, expected).equals(bytes)) mismatch();
        }
    }
    return total;
}
