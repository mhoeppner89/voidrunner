import {readGzipResponse} from './modelDelivery.js';

export const STATION_ARCHIVE_MAGIC = 0x31535256; // VRS1, little endian

// A UTF-8 directory follows the eight-byte header. All offsets are relative
// to the even-aligned payload so face labels can be viewed as Uint16 directly.
export function unpackStationSystem(buffer) {
    const header = new DataView(buffer);
    if (header.byteLength < 8 || header.getUint32(0, true) !== STATION_ARCHIVE_MAGIC)
        throw Error('Invalid station archive');
    const size = header.getUint32(4, true);
    const directory = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size)));
    const start = 8 + size + size % 2;
    const blocks = directory.blocks.map(([offset, length]) => new Uint8Array(buffer, start + offset, length));
    return {...directory, blocks, geometry: new Map()};
}

async function readStationSystem(id, priority) {
    const url = new URL('../../assets/station-lod/' + id + '.bin.gz', import.meta.url);
    let bytes;
    if (url.protocol === 'file:' && globalThis.process?.versions?.node) {
        const {readFile} = await import('node:fs/promises');
        const {gunzipSync} = await import('node:zlib');
        const data = gunzipSync(await readFile(url));
        bytes = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
    } else {
        const response = await fetch(url, {priority});
        if (!response.ok) throw Error('Station archive ' + id + ': HTTP ' + response.status);
        bytes = await readGzipResponse(response, STATION_ARCHIVE_MAGIC);
    }
    const archive = unpackStationSystem(bytes);
    if (archive.system !== id) throw Error('Wrong station archive for ' + id);
    return archive;
}

// Coalesce concurrent flight, gate and cinematic reads. Keep recent decoded
// data across visits without pinning a whole career's geometry on a phone.
const pending = new Map(), recent = new Map();
export function loadStationSystem(id, priority = 'auto') {
    if (recent.has(id)) {
        const ready = recent.get(id);
        recent.delete(id);
        recent.set(id, ready);
        return ready;
    }
    if (pending.has(id)) return pending.get(id);
    const request = readStationSystem(id, priority).then(data => {
        recent.set(id, request);
        if (recent.size > 3) recent.delete(recent.keys().next().value);
        return data;
    }).finally(() => pending.delete(id));
    pending.set(id, request);
    return request;
}
