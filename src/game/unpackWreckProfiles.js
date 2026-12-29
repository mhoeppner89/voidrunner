import {collisionTables} from './packedColliders.js';

// Decode the baker's integer deltas straight into the shared collision arrays.
// Coordinates were authored to six decimal places. Keep them as doubles until
// after applying each wreck's scale, just as with the original numeric literals.
function unpack(encoded, target, start, stride, divisor) {
    const bytes = atob(encoded);
    let previous = 0, offset = 0;
    for (let i = start; i < target.length; i += stride) {
        let word = 0, shift = 0, byte;
        do {
            byte = bytes.charCodeAt(offset++);
            word |= (byte & 127) << shift;
            shift += 7;
        } while (byte & 128);
        previous += (word >>> 1) ^ -(word & 1);
        target[i] = previous / divisor;
    }
}

function restoreOrder(bytes, [codes, jumps], indices, count = indices.length) {
    let next = 0;
    for (let i = 0; i < count; i++) {
        const code = bytes[codes+i];
        if (code === 1) indices[i] = next++;
        else if (code) {
            // Each of the last 16 corners has three codes (same, -1, +1).
            const delta = (code-2) % 3;
            indices[i] = indices[i-1-Math.floor((code-2)/3)] + ((delta >>> 1) ^ -(delta & 1));
        } else {
            let word = 0, shift = 0, byte;
            do {
                byte = bytes[jumps++];
                word |= (byte & 127) << shift;
                shift += 7;
            } while (byte & 128);
            indices[i] = (i ? indices[i-1] : 0) + ((word >>> 1) ^ -(word & 1));
        }
    }
}

export function unpackWreckProfiles(profiles, buffer) {
    if (buffer instanceof ArrayBuffer) buffer = new Uint8Array(buffer);
    const tables = buffer && collisionTables(buffer);
    let lookup, refs;
    for (const sections of Object.values(profiles)) {
        for (let i = 0; i < sections.length; i++) {
            const {vertexCount, indexCount, axes, order, ...metadata} = sections[i];
            const vertices = new Float64Array(vertexCount * 3);
            const indices = new Uint16Array(indexCount);
            if (tables) {
                if (!refs || refs.length < vertexCount) {
                    lookup = new Int32Array(vertexCount);
                    refs = new Uint32Array(vertexCount);
                }
                for (let axis=0;axis<3;axis++) {
                    const [offset,size,order] = axes[axis];
                    tables.read(offset,size,lookup);
                    restoreOrder(tables.body,order,refs,vertexCount);
                    for(let j=0;j<vertexCount;j++) vertices[3*j+axis] = lookup[refs[j]] / 1e6;
                }
                restoreOrder(tables.body, order, indices);
            } else {
                for (let axis = 0; axis < 3; axis++) unpack(axes[axis], vertices, axis, 3, 1e6);
                unpack(order, indices, 0, 1, 1);
            }
            sections[i] = {...metadata, vertices, indices};
        }
    }
    return Object.freeze(profiles);
}
