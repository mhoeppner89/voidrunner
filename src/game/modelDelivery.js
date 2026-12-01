// Preview, station, traffic and predictive loading can ask for the same GLB.
// Share the network read, never the mutable scene. After the first successful
// read, the browser's HTTP cache may supply subsequent reads in this page.
const pending = new Map();
const downloaded = new Set();

export async function readGzipResponse(response) {
    // When the host supplies Content-Encoding, fetch has already inflated the file.
    if (response.headers.get('content-encoding')?.toLowerCase().split(/,\s*/).includes('gzip')) {
        const bytes = await response.arrayBuffer();
        const header = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
        if (header[0] !== 0x1f || header[1] !== 0x8b) return bytes;
        // A server can also gzip an already packed file as a transport encoding.
        response = new Response(bytes);
    }
    if (typeof DecompressionStream === 'function')
        return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const {gunzipSync} = await import('../../vendor/fflate-0.8.2/browser.js');
    return gunzipSync(new Uint8Array(await response.arrayBuffer())).buffer;
}
export const modelNetworkBusy = () => pending.size > 0;

export function fetchModelBytes(url, priority = 'auto') {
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
    const key = globalThis.document?.baseURI ? new URL(url, document.baseURI).href : String(url);
    const active = pending.get(key);
    if (active) return active;
    const read = fetch(url, {priority, cache: downloaded.has(key) ? 'force-cache' : 'default'})
        .then(async response => {
            if (!response.ok) throw new Error(`GLB ${key}: HTTP ${response.status}`);
            // Static hosts normally serve .gz as a file. Hosts setting
            // Content-Encoding have already let fetch decode this body.
            const packed = /\.glb\.gz(?:[?#]|$)/.test(key);
            const bytes = packed
                ? await readGzipResponse(response)
                : await response.arrayBuffer();
            if (packed && (bytes.byteLength < 12 || new DataView(bytes).getUint32(0,true) !== 0x46546c67))
                throw new Error(`Invalid packed GLB ${key}`);
            downloaded.add(key);
            return bytes;
        }).finally(() => pending.delete(key));
    pending.set(key, read);
    return read;
}

export function fieldModelURL(file) {
    return globalThis.document?.documentElement?.hasAttribute('data-packed-models')
        ? file + '.gz' : file;
}
