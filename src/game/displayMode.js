import { isAppleTouchDevice } from './renderWork.js';
import { nativeBridgeAvailable } from './multiplayer/nativeLink.js';

// On a landscape Home Screen launch WebKit can subtract the old portrait
// inset from both innerHeight and the touchable viewport (366 vs 414 on iPhone 11).
export function installIphoneViewport(target = window) {
    const { navigator, document } = target;
    if (!navigator.standalone || navigator.platform !== 'iPhone' || nativeBridgeAvailable(target)) return;
    const root = document.documentElement;
    root.classList.add('iphone-standalone');
    const meta = document.querySelector('meta[name="viewport"]');
    let pending;
    function check() {
        const { innerWidth, innerHeight, outerWidth, outerHeight, visualViewport } = target;
        if (document.hidden || innerWidth <= innerHeight || innerWidth !== outerWidth
            || innerHeight >= outerHeight || visualViewport?.scale !== 1 || visualViewport.height !== innerHeight
            || document.activeElement?.matches('input, textarea, [contenteditable]')
            || root.getBoundingClientRect().height !== outerHeight) return;

        // If the large CSS viewport filled the screen but hit testing still
        // stops short, make WebKit recalculate the insets once. Never reload.
        const original = meta?.content;
        if (!original?.includes('viewport-fit=cover')) return;
        function restore() {
            target.clearTimeout(timeout);
            target.removeEventListener('resize', restore);
            target.removeEventListener('pagehide', restore);
            meta.content = original;
        }
        const timeout = target.setTimeout(restore, 350);
        target.addEventListener('resize', restore);
        target.addEventListener('pagehide', restore);
        meta.content = original.replace('viewport-fit=cover', 'viewport-fit=contain');
    }
    function schedule() {
        target.clearTimeout(pending);
        if (!document.hidden) pending = target.setTimeout(check, 250);
    }
    target.addEventListener('pageshow', schedule);
    target.addEventListener('orientationchange', schedule);
    document.addEventListener('visibilitychange', schedule);
    schedule();
}

export function displayMode(target = globalThis.window) {
    const doc = target?.document;
    const element = doc?.documentElement;
    const native = nativeBridgeAvailable(target);
    // A tab temporarily using element fullscreen still needs its exit key.
    const elementActive = doc?.fullscreenElement || doc?.webkitFullscreenElement;
    const standalone = target?.navigator?.standalone === true
        || Boolean(target?.matchMedia?.('(display-mode: standalone)').matches)
        || (!elementActive && Boolean(target?.matchMedia?.('(display-mode: fullscreen)').matches));
    const iosBrowser = !native && !standalone && isAppleTouchDevice(target?.navigator);
    const canElementFullscreen = Boolean(element && (
        (doc.fullscreenEnabled !== false && typeof element.requestFullscreen === 'function')
        || (doc.webkitFullscreenEnabled !== false && typeof element.webkitRequestFullscreen === 'function')
    ));
    return { native, standalone, iosBrowser, canElementFullscreen };
}
