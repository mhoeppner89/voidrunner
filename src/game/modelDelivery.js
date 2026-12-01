// Preview, station, traffic and predictive loading can ask for the same GLB.
// Share the network read, never the mutable scene. After the first successful
// read, the browser's HTTP cache may supply subsequent reads in this page.
const pending = new Map();
const downloaded = new Set();

export async function readGzipResponse(response, magic) {
    // When the host supplies Content-Encoding, fetch has already inflated the file.
    if (response.headers.get('content-encoding')?.toLowerCase().split(/,\s*/).includes('gzip')) {
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength >= 4 && new DataView(bytes).getUint32(0, true) === magic) return bytes;
        // A server can also gzip an already packed file as a transport encoding.
        response = new Response(bytes);
    }
    if (typeof DecompressionStream === 'function')
        return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const {gunzipSync} = await import('../../vendor/fflate-0.8.2/browser.js');
    return gunzipSync(new Uint8Array(await response.arrayBuffer())).buffer;
}
export const modelNetworkBusy = () => pending.size > 0;

function modelKey(url) {
    // Wrecks already select their delivery URL at the streaming queue. Keep
    // unpackaged reviews, external models and shared texture URLs as supplied.
    if (globalThis.document?.documentElement?.hasAttribute('data-packed-models')) {
        const path = new URL(url, document.baseURI);
        const models = new URL('../../assets/models/', import.meta.url);
        if (path.href.startsWith(models.href) && path.pathname.endsWith('.glb') &&
            !path.href.startsWith(models.href + 'wrecks/')) {
            path.pathname += '.gz';
            url = path.href;
        }
    }
    return globalThis.document?.baseURI ? new URL(url, document.baseURI).href : String(url);
}

export function promoteHullDownload(url) {
    const state = pending.get(modelKey(url));
    if (state) {
        state.foreground = true;
        state.wake?.();
    }
}

export function fetchModelBytes(url, priority = 'auto') {
    const key = modelKey(url);
    const background = priority === 'background-hull';
    const active = pending.get(key);
    if (active) {
        if (!background) promoteHullDownload(url);
        return active.promise;
    }
    const state = {foreground:!background};
    const packed = /\.glb\.gz(?:[?#]|$)/.test(key);
    const request = background && packed && globalThis.navigator?.onLine !== false
        ? import('./backgroundHull.js').then(module=>module.fetchBackgroundHull(key,state))
            .catch(async()=>({response:await fetch(key)}))
        : fetch(key, {priority:background?'low':priority, cache:downloaded.has(key)?'force-cache':'default'}).then(response=>({response}));
    state.promise = request.then(async ({response,blob})=>{
        if (!response.ok) throw new Error(`GLB ${key}: HTTP ${response.status}`);
        const bytes = packed ? await readGzipResponse(response,0x46546c67) : await response.arrayBuffer();
        if (packed && (bytes.byteLength<12 || new DataView(bytes).getUint32(0,true)!==0x46546c67))
            throw new Error(`Invalid packed GLB ${key}`);
        if (blob) globalThis.navigator?.serviceWorker?.controller?.postMessage({type:'cache-hull',url:key,blob});
        downloaded.add(key);
        return bytes;
    }).finally(()=>pending.delete(key));
    pending.set(key,state);
    return state.promise;
}

export function fieldModelURL(file) {
    return globalThis.document?.documentElement?.hasAttribute('data-packed-models')
        ? file + '.gz' : file;
}
