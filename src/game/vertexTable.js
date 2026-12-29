// Each entry holds one vertex attribute, with the original bits including
// signed zero. Only civilian hulls need a shared prefix. All other tables
// travel in the model, including the offline starter ship.
export function expandVertexTable(source, table, count, shared) {
    const {byteOffset, byteStride, localCount, commonCount, commonOffset} = table;
    const values = byteOffset + 2 * count;
    const stride = byteStride / 4;
    if (!Number.isInteger(stride) || stride < 1 || stride > 4 || !Number.isInteger(count) ||
        localCount+commonCount > 65536 || values + localCount * byteStride > source.length ||
        (commonCount && commonOffset + commonCount * byteStride > (shared?.length ?? 0)))
        throw Error('Truncated ship vertex table');
    const start = commonCount * byteStride;
    const words = new Uint8Array(start + localCount * byteStride);
    if (start) words.set(shared.subarray(commonOffset, commonOffset + start));
    // Reassemble the byte planes once. Word copies preserve the bit pattern
    // on either endianness and avoid a byte loop for every vertex.
    let cursor = values;
    for (let lane=0; lane<byteStride; lane++)
        for (let i=start+lane; i<words.length; i+=byteStride) words[i]=source[cursor++];
    const data = new Uint32Array(words.buffer), out = new Uint32Array(count * stride);
    let id=0, dst=0;
    for (let i=0; i<count; i++) {
        id=(id + source[byteOffset+i] + (source[byteOffset+count+i]<<8)) & 65535;
        if (id >= commonCount+localCount) throw Error('Invalid ship vertex reference');
        let pos=id*stride;
        out[dst++]=data[pos++];
        if (stride>=2) out[dst++]=data[pos++];
        if (stride>=3) out[dst++]=data[pos++];
        if (stride===4) out[dst++]=data[pos];
    }
    return new Uint8Array(out.buffer);
}
