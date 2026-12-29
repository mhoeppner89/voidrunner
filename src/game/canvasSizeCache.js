// WebKit can keep a native observer callback alive after disconnect, including
// while an old canvas is parked. Never close that callback over its renderer.
// A temporary disconnect (for example changing rooms) keeps the subscription.
const subscriptions = new WeakMap();
function deliver(entries, observer) {
    subscriptions.get(observer)?.(entries);
}
export function observeView(callback, Observer = ResizeObserver) {
    const observer = new Observer(deliver);
    subscriptions.set(observer, callback);
    return observer;
}
export function releaseViewObserver(observer) {
    if (!observer) return;
    subscriptions.delete(observer);
    observer.disconnect();
}

// The landscape prompt covers the entire dock. Visibility observers still
// report the WebGL canvases behind it as visible. Read the UI's existing
// state so checking a frame doesn't force a layout on either phone.
export function orientationNoticeVisible() {
    const notice = document.getElementById('rotate-notice');
    return !!notice && !notice.classList.contains('is-hidden');
}

// Hull canvases have no padding or border. ResizeObserver supplies their CSS
// size after layout, so HUD writes do not force a synchronous layout read on
// every draw. DPR remains a draw-time input and never invalidates CSS sizing.
export class CanvasSizeCache {
    constructor(Observer = globalThis.ResizeObserver) {
        this.sizes = new WeakMap();
        this.observer = Observer ? new Observer(entries => {
            for (const { target, contentRect } of entries) {
                this.sizes.set(target, {
                    width: Math.round(contentRect.width),
                    height: Math.round(contentRect.height),
                });
            }
        }) : null;
    }
    get(canvas) {
        let size = this.sizes.get(canvas);
        if (!size || !this.observer) {
            size = { width: canvas.clientWidth, height: canvas.clientHeight };
            this.sizes.set(canvas, size);
            this.observer?.observe(canvas);
        }
        return size;
    }
    disconnect() {
        this.observer?.disconnect();
        this.sizes = new WeakMap();
    }
}
