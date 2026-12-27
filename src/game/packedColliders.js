import {readGzipResponse} from './modelDelivery.js';

// VRC3, followed by the little-endian collision payload.
export const COLLISION_MAGIC = 0x33435256;

// The build writes exact Float32 bit patterns once per distinct coordinate in
// each axis. A reference selects the original bits, including signed zero.
function decodeReferences(bytes, offset, target, axis=0, stride=1, dictionary) {
    let previous = 0;
    for (let i=axis;i<target.length;i+=stride) {
        let word=0, shift=0, byte;
        do {
            byte=bytes[offset++];
            word |= (byte & 127) << shift;
            shift += 7;
        } while (byte & 128);
        previous += (word >>> 1) ^ -(word & 1);
        target[i] = dictionary ? dictionary[previous] : previous;
    }
}
function expandAxes(buffer, axes, count) {
    const words = new Uint32Array(count * axes.length);
    for (const [axis, [dictionaryOffset, size, referenceOffset]] of axes.entries()) {
        // The coordinate words are themselves delta-coded. Unsigned writes
        // restore wraparound exactly, including the sign bit of negative zero.
        const dictionary = new Uint32Array(size);
        decodeReferences(buffer,dictionaryOffset,dictionary);
        decodeReferences(buffer,referenceOffset,words,axis,axes.length,dictionary);
    }
    return new Float32Array(words.buffer);
}

export function unpackShipColliders(buffer, profiles) {
    if (buffer instanceof ArrayBuffer) buffer = new Uint8Array(buffer);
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
        Object.defineProperty(profile, 'indices', {configurable:true, enumerable:true, get() {
            const value = new Index(count);
            decodeReferences(buffer,offset,value);
            Object.defineProperty(profile,'indices',{value});
            return value;
        }});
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
        bytes = gunzipSync(await readFile(url));
    } else {
        const response = await fetch(url);
        if (!response.ok) throw Error('Could not load collision data: ' + response.status);
        bytes = new Uint8Array(await readGzipResponse(response, COLLISION_MAGIC));
    }
    if (bytes.byteLength < 4 || new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) !== COLLISION_MAGIC)
        throw Error('Invalid collision archive');
    // Keep the inflated backing store. Dropping the four-byte header does
    // not require a second copy of the complete fleet or wreck archive.
    return bytes.subarray(4);
}

export async function loadShipColliders(url, profiles) {
    return unpackShipColliders(await loadCollisionBuffer(url), profiles);
}
