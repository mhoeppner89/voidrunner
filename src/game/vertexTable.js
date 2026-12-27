// Civilian shipyards reuse the same panel angles. Dictionary entries are the
// original IEEE bytes, including signed zero. Expansion preserves vertex order
// and seams, so damage, contact shadows and the collision model stay aligned.
export function expandVertexTable(source, table, count, shared) {
    const {byteOffset, byteStride, localCount, commonCount, commonOffset} = table;
    const values = byteOffset + 2 * count;
    if (values + localCount * byteStride > source.length ||
        (commonCount && commonOffset + commonCount * byteStride > shared.length))
        throw Error('Truncated ship vertex table');
    const local = new Uint8Array(localCount * byteStride);
    // Each byte plane and the two halves of the delta stream compress
    // independently. No floating point arithmetic is needed for decoding.
    let cursor = values;
    for (let lane=0; lane<byteStride; lane++)
        for (let i=lane; i<local.length; i+=byteStride) local[i]=source[cursor++];
    const out = new Uint8Array(count * byteStride);
    let id=0, dst=0;
    for (let i=0; i<count; i++) {
        id=(id + source[byteOffset+i] + (source[byteOffset+count+i]<<8)) & 65535;
        if (id >= commonCount+localCount) throw Error('Invalid ship vertex reference');
        const common=id<commonCount;
        const data=common ? shared : local;
        let pos=common ? commonOffset+id*byteStride : (id-commonCount)*byteStride;
        for (let j=0; j<byteStride; j++) out[dst++]=data[pos++];
    }
    return out;
}
