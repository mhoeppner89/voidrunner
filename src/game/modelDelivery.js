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

// Safari does not expose the Network Information API. A recent slow model
// transfer is also enough reason to hold off on speculative multi-MB reads.
// The pilot's own ship, visible traffic and active encounters never wait.
const slowUntilKey = 'wws-model-prefetch-after';
let busyLinkUntil;
export function limitModelPrefetch() {
    if (busyLinkUntil === undefined) {
        // A reload can be an offline resume. Don't immediately retry a
        // prediction we just skipped in this tab, even on a fast cache hit.
        busyLinkUntil = 0;
        try {
            const remaining = Number(globalThis.sessionStorage?.getItem(slowUntilKey)) - Date.now();
            if (remaining > 0) busyLinkUntil = performance.now() + Math.min(remaining, 120000);
        } catch { /* Private browsing may disable storage. */ }
    }
    const link = globalThis.navigator?.connection;
    return globalThis.navigator?.onLine === false || link?.saveData || /^(?:slow-)?[23]g$/.test(link?.effectiveType) ||
        (link?.downlink > 0 && link.downlink < 2) || (busyLinkUntil > 0 && performance.now() < busyLinkUntil);
}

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

async function readModel(key, priority) {
    const magic = /\.glb\.gz(?:[?#]|$)/.test(key) ? 0x46546c67
        : /\/shared\/[a-f0-9]{64}\.bin\.gz(?:[?#]|$)/.test(key) ? 0x31475256 : 0; // VRG1
    const start = performance.now();
    const response = await fetch(key, {priority, cache:downloaded.has(key) ? 'force-cache' : 'default'});
    if (!response.ok) throw new Error(`GLB ${key}: HTTP ${response.status}`);
    const bytes = magic ? await readGzipResponse(response, magic) : await response.arrayBuffer();
    if (magic && (bytes.byteLength < 12 || new DataView(bytes).getUint32(0, true) !== magic))
        throw new Error(`Invalid packed GLB ${key}`);
    const end = performance.now();
    if (end-start > 3500 && bytes.byteLength >= 128*1024 && !globalThis.document?.hidden) {
        busyLinkUntil = end + 120000;
        try { globalThis.sessionStorage?.setItem(slowUntilKey, String(Date.now()+120000)); } catch {}
    }
    downloaded.add(key);
    return bytes;
}

// A confirmed chart course can reuse the player hull's single staging slot
// after launch. Do not retain the inflated model if the pilot changes course.
let primedModel, courseExpiry;
function clearPrime() {
    clearTimeout(courseExpiry);
    courseExpiry = undefined;
    primedModel = undefined;
}
export function primeModelBytes(url, course = false) {
    const key = modelKey(url);
    if (primedModel?.key === key) return primedModel.promise;
    if (course && ((primedModel && !courseExpiry) || downloaded.has(key) || modelNetworkBusy() || limitModelPrefetch())) return;
    clearPrime();
    const promise = fetchModelBytes(url, course ? 'low' : 'high');
    primedModel = {key, promise};
    if (course) courseExpiry = setTimeout(clearPrime, 15000);
    promise.catch(() => { if (primedModel?.promise === promise) clearPrime(); });
    return promise;
}

// The cockpit used to decode this large panorama into a hidden Image as
// well as the flight renderer's bitmap. Only the renderer needs decoded pixels.
let primedSky;
export function flightSkyBlob(prime = false) {
    const promise = primedSky ?? fetch('./art/sky/milky-way-wide-alpha-v3.webp').then(response => {
        if (!response.ok) throw Error('Galactic band HTTP '+response.status);
        return response.blob();
    });
    primedSky = prime ? promise : undefined;
    if (prime) promise.catch(() => { if (primedSky === promise) primedSky = undefined; });
    return promise;
}

export function fetchModelBytes(url, priority = 'auto') {
    const key = modelKey(url);
    if (primedModel?.key === key) {
        const {promise} = primedModel;
        clearPrime();
        return promise;
    }
    const active = pending.get(key);
    if (active) return active;
    const promise = readModel(key, priority).finally(() => pending.delete(key));
    pending.set(key, promise);
    return promise;
}

// The packager lists the exact shared maps needed to use cached wrecks offline.
export const WRECK_DEPENDENCIES = [];
export function fieldModelURL(file) {
    return globalThis.document?.documentElement?.hasAttribute('data-packed-models')
        ? file + '.gz' : file;
}
