// Device diagnostics. Patches are local to the live flight and never enter a save.
import { pixelRenderSize } from './retroDisplay.js';

const releases = new WeakMap();

export function pinFlightPerformance(runtime, settings) {
    if (!runtime) throw Error('A flight session is required.');
    if (settings == null) {
        releases.get(runtime)?.();
        return;
    }
    const { fps, width, bloom, stableDeadline = true } = settings;
    if (![30, 60].includes(fps) || !Number.isInteger(width) || width <= 0 ||
        (bloom !== undefined && typeof bloom !== 'boolean')) throw Error('Invalid performance pin.');
    const view = runtime.renderer, budget = runtime.renderBudget;
    if (!view || !budget || runtime.save.player.dockedAt) throw Error('Launch before pinning performance.');
    releases.get(runtime)?.();
    const restore = [];
    const createdBloom = bloom === true && !view.bloomSceneTarget;
    function patch(object, name, fn) {
        const previous = Object.getOwnPropertyDescriptor(object, name);
        object[name] = fn;
        restore.push(() => {
            if (object[name] !== fn) return;
            if (previous) Object.defineProperty(object, name, previous);
            else delete object[name];
        });
    }
    function release() {
        for (const undo of restore.reverse()) undo();
        if (createdBloom && view.bloomSceneTarget) {
            view.bloomSceneTarget.dispose();
            for (const target of view.bloomBlurTargets) target.dispose();
            view.bloomQuad.geometry.dispose();
            for (const name of ['bloomBrightMaterial', 'bloomBlurMaterial', 'bloomCompositeMaterial']) {
                view[name].dispose();
                view[name] = undefined;
            }
            view.bloomSceneTarget = view.bloomQuad = view.bloomCamera = undefined;
            view.bloomBlurTargets = [];
        }
        releases.delete(runtime);
        budget.reset();
        runtime.resetQualitySample();
        view.resize();
    }
    patch(budget, 'target', () => fps);
    patch(budget, 'observe', () => {});
    if (stableDeadline) {
        // Keep a fixed phase on displays whose rAF stamps round to whole ms.
        // Re-anchoring a 60 Hz deadline to a rounded stamp can discard a real refresh.
        const interval = 1000 / fps;
        patch(budget, 'take', function (now) {
            this.rate = fps;
            const due = now + 2;
            if (this.nextAt !== undefined && due < this.nextAt) return null;
            const prior = this.lastAt;
            // After a nearly full missed slot, use the actual refresh as the
            // new phase. Otherwise alternating 16/17 ms timestamps can keep
            // a 60 Hz display straddling a deadline and discard live frames.
            const late = now - (this.nextAt ?? now);
            this.nextAt = (late >= interval - 3 ? now : (this.nextAt ?? now)) + interval;
            this.lastAt = now;
            return prior === undefined ? 1 / fps : Math.min(.1, Math.max(0, (now - prior) / 1000));
        });
    }
    patch(runtime, 'sampleFlightQuality', () => {});
    if (bloom !== undefined) patch(view, 'bloomEnabled', () => bloom);
    patch(view, 'applyResize', () => {
        const rect = view.container.getBoundingClientRect();
        const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
        const size = pixelRenderSize(w, h, width, true, Infinity);
        const canvas = view.canvas;
        const changed = canvas.width !== size.width || canvas.height !== size.height;
        if (changed) view.renderer.setSize(size.width, size.height, false);
        view.resizePending = false;
        view.viewportWidth = w;
        view.viewportHeight = h;
        Object.assign(canvas.style, { width: w+'px', height: h+'px', maxWidth: 'none' });
        canvas.dataset.pixelScale = String(size.scale);
        canvas.dataset.renderResolution = size.width+'x'+size.height;
        view.camera.aspect = w / h;
        view.camera.updateProjectionMatrix();
        if (changed && view.bloomSceneTarget) view.resizeBloomTargets();
        if (changed && view.pixelSceneTarget) view.ensurePixelPipeline();
    });
    const restart = budget.restart;
    patch(budget, 'restart', function () {
        if (runtime.save.player.dockedAt) release();
        return restart.call(this);
    });
    budget.reset();
    view.resize();
    releases.set(runtime, release);
}
