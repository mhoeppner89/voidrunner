import {gzipSync} from 'node:zlib';

// Small deflate blocks adapt better as a mesh switches between positions,
// normals and indices. They cost more headers on some assets (especially
// embedded images), so choose per file and keep the standard gzip format.
export function gzipDelivery(data) {
    const regular = gzipSync(data, {level:9});
    if (regular.length < 16384 || regular.length > data.length * .82) return regular;
    const smallerBlocks = gzipSync(data, {level:9, memLevel:6});
    return smallerBlocks.length < regular.length ? smallerBlocks : regular;
}
