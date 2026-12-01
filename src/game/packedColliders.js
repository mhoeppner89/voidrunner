import {readGzipResponse} from './modelDelivery.js';

// VRC1, followed by the little-endian collision payload.
export const COLLISION_MAGIC = 0x31435256;

// The build writes exact Float32 bit patterns once per distinct coordinate in
// each axis. A reference selects the original bits, including signed zero.
function expandAxes(buffer, axes, count) {
    const words = new Uint32Array(count * axes.length);
    for (const [axis, [dictionaryOffset, size, referenceOffset]] of axes.entries()) {
        const dictionary = new Uint32Array(buffer, dictionaryOffset, size);
        const Reference = size <= 256 ? Uint8Array : size <= 65536 ? Uint16Array : Uint32Array;
        const references = new Reference(buffer, referenceOffset, count);
        for (let i = 0; i < count; i++) words[i * axes.length + axis] = dictionary[references[i]];
    }
    return new Float32Array(words.buffer);
}

export function unpackShipColliders(buffer, profiles) {
    function restore(profile) {
        for (const key of ['vertices', 'boxes']) {
            const [axes, count] = profile[key];
            Object.defineProperty(profile, key, {configurable:true, enumerable:true, get() {
                const value = expandAxes(buffer, axes, count);
                Object.defineProperty(profile, key, {value});
                return value;
            }});
        }
        const Index = profile.indexBytes === 2 ? Uint16Array : Uint32Array;
        const [offset, count] = profile.indices;
        const indices = new Index(buffer, offset, count);
        for (let i = 1; i < count; i++) indices[i] += indices[i - 1];
        profile.indices = indices;
        for (const part of Object.values(profile.parts ?? {})) restore(part);
    }
    for (const profile of Object.values(profiles)) restore(profile);
    return profiles;
}

export async function loadCollisionBuffer(url) {
    let bytes;
    if (url.protocol === 'file:' && globalThis.process?.versions?.node) {
        const {readFile} = await import('node:fs/promises');
        const {gunzipSync} = await import('node:zlib');
        const raw = gunzipSync(await readFile(url));
        bytes = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    } else {
        const response = await fetch(url);
        if (!response.ok) throw Error('Could not load collision data: ' + response.status);
        bytes = await readGzipResponse(response, COLLISION_MAGIC);
    }
    if (bytes.byteLength < 4 || new DataView(bytes).getUint32(0, true) !== COLLISION_MAGIC)
        throw Error('Invalid collision archive');
    return bytes.slice(4);
}

export async function loadShipColliders(url, profiles) {
    return unpackShipColliders(await loadCollisionBuffer(url), profiles);
}
