import { isAppleTouchDevice } from './renderWork.js';
import { nativeBridgeAvailable } from './multiplayer/nativeLink.js';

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
