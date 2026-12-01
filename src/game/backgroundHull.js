// A distant 4K hull starts transferring immediately. Keep its transfer small
// enough to share a mobile link with the cockpit, sound and nearby traffic.
// A promotion wakes the reader and requests the entire remainder at once.
const BLOCK = 128 * 1024;
const INTERVAL_MS = 750;

export async function fetchBackgroundHull(url, state) {
    const parts = [];
    let offset = 0, total, validator;
    while (total === undefined || offset < total) {
        const began = performance.now();
        const headers = {Range:`bytes=${offset}-${state.foreground ? '' : offset+BLOCK-1}`};
        if (validator) headers['If-Range'] = validator;
        let response;
        try {
            response = await fetch(url,{headers,priority:state.foreground?'high':'low'});
        } catch {
            // Some CDNs encode a partial .gz body as an HTTP gzip response.
            // Fetch cannot inflate that fragment. Retry the ordinary asset.
            return {response:await fetch(url)};
        }
        // Static hosts without byte ranges and the offline release cache
        // supply a complete response to the first range request.
        if (response.status !== 206) return {response};
        const range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range') ?? '');
        const etag=response.headers.get('etag');
        const version = (etag && !etag.startsWith('W/') ? etag : null) ?? response.headers.get('last-modified');
        if (!range || !version || (validator && version!==validator) || +range[1]!==offset ||
            +range[2]<offset || +range[3]<=+range[2] || (total!==undefined && +range[3]!==total) ||
            response.headers.get('content-encoding')) {
            await response.body?.cancel();
            return {response:await fetch(url)};
        }
        validator=version;
        total=+range[3];
        const part = await response.arrayBuffer();
        if (part.byteLength!==+range[2]-offset+1) throw Error('Incomplete hull range '+url);
        parts.push(part);
        offset+=part.byteLength;
        if (offset<total && !state.foreground) {
            await new Promise(resolve=>{
                const timer=setTimeout(resolve,Math.max(0,INTERVAL_MS-(performance.now()-began)));
                state.wake=()=>{clearTimeout(timer);resolve();};
            });
            state.wake=undefined;
        }
    }
    const blob = new Blob(parts,{type:'application/gzip'});
    return {response:new Response(blob),blob};
}
