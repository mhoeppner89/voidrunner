// The Pages build stamps this identifier and the worker cache together.
// A release can contain several deployments with the same menu version.
export const GAME_BUILD = 'voidrunner-v880-companion-radio';

export function registerGameWorker() {
    const workers = navigator.serviceWorker;
    // Keep a manual check's versioned worker URL on subsequent visits.
    // Switching it back would reinstall the same release and prompt again.
    const current = workers.controller?.scriptURL;
    const url = new URL('./sw.js', document.baseURI);
    if (current && new URL(current).pathname === url.pathname)
        url.search = new URL(current).search;
    return workers.register(url, {updateViaCache:'none'});
}

function waitForControl(workers, worker, signal) {
    return new Promise((resolve, reject) => {
        function check() {
            if (worker.state !== 'redundant' && !signal.aborted &&
                !(worker.state === 'activated' && workers.controller === worker)) return;
            signal.removeEventListener('abort', check);
            workers.removeEventListener('controllerchange', check);
            worker.removeEventListener('statechange', check);
            if (signal.aborted || worker.state === 'redundant') reject(new Error('Update did not activate'));
            else resolve();
        }
        signal.addEventListener('abort', check);
        workers.addEventListener('controllerchange', check);
        worker.addEventListener('statechange', check);
        check();
    });
}

export async function checkGameUpdate(signal, installing) {
    // Read the same release marker that owns the offline cache. A unique URL
    // also bypasses cached responses from a previous Pages deployment.
    const url = new URL('./sw.js', document.baseURI);
    url.searchParams.set('check', Date.now());
    const response = await fetch(url, {cache:'no-store', signal});
    if (!response.ok) throw new Error('Update check unavailable');
    const build = (await response.text()).match(/^const CACHE = '(voidrunner-v[\w.-]+)';/m)?.[1];
    if (!build) throw new Error('Missing game build');
    if (build === GAME_BUILD) return false;

    installing();
    const workers = navigator.serviceWorker;
    url.search = '';
    url.searchParams.set('release', build);
    const registration = await workers.register(url, {updateViaCache:'none'});
    const next = registration.installing || registration.waiting || registration.active;
    if (next?.scriptURL !== url.href) throw new Error('Update unavailable');
    await waitForControl(workers, next, signal);
    return true;
}
