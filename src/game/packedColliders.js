import {readGzipResponse} from './modelDelivery.js';

// VRC5 groups coordinate bytes by significance. Reject old layouts before
// applying an offset from another release to a cached file.
export const COLLISION_MAGIC = 0x35435256;

export function collisionTables(bytes) {
    const stride = new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true);
    if (4+4*stride > bytes.length) throw Error('Truncated collision tables');
    return {
        body: bytes.subarray(4+stride*4),
        read(offset, count, target) {
            let previous = 0;
            for (let i=0;i<count;i++) {
                const at = 4+offset+i;
                const word = bytes[at] | (bytes[at+stride]<<8) |
                    (bytes[at+2*stride]<<16) | (bytes[at+3*stride]<<24);
                previous += (word >>> 1) ^ -(word & 1);
                target[i] = previous;
            }
        },
    };
}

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
        target[i] = dictionary ? dictionary[previous >>> 1] | (previous << 31) : previous;
    }
}
function expandAxes(tables, axes, count) {
    const words = new Uint32Array(count * axes.length);
    for (const [axis, [dictionaryOffset, size, referenceOffset]] of axes.entries()) {
        // Each reference restores the exact sign, including negative zero.
        const dictionary = new Uint32Array(size);
        tables.read(dictionaryOffset,size,dictionary);
        decodeReferences(tables.body,referenceOffset,words,axis,axes.length,dictionary);
    }
    return new Float32Array(words.buffer);
}

// Reproduce bake-ship-colliders' arithmetic, including its single final
// Float32 rounding. No resolution or collision surface is lost.
function expandBoxes(buffer, {min,max,grid}, [offset,count]) {
    const boxes = new Float32Array(count * 6);
    for (let axis = 0; axis < 3; axis++) {
        const base = min[axis], step = (max[axis] - base) / grid[axis];
        for (let i = 0; i < count; i++) {
            const at = offset + axis*count + i;
            const cell = buffer[at];
            boxes[i*6+axis] = base + cell*step;
            boxes[i*6+axis+3] = base + (cell+buffer[at+3*count])*step;
        }
    }
    return boxes;
}

export function unpackShipColliders(buffer, profiles) {
    if (buffer instanceof ArrayBuffer) buffer = new Uint8Array(buffer);
    const tables = collisionTables(buffer);
    function restore(profile) {
        for (const key of ['vertices', 'boxes']) {
            const layout = profile[key];
            Object.defineProperty(profile, key, {configurable:true, enumerable:true, get() {
                const value = key === 'boxes' ? expandBoxes(tables.body, profile, layout)
                    : expandAxes(tables, layout[0], layout[1]);
                Object.defineProperty(profile, key, {value});
                return value;
            }});
        }
        const Index = profile.indexBytes === 2 ? Uint16Array : Uint32Array;
        const [offset, count] = profile.indices;
        Object.defineProperty(profile, 'indices', {configurable:true, enumerable:true, get() {
            const value = new Index(count);
            decodeReferences(tables.body,offset,value);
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
        // The worker has revisioned keys. Revalidate on the first uncontrolled
        // visit too, where an HTTP cache can still contain the old layout.
        const response = await fetch(url, {cache:'no-cache'});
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
