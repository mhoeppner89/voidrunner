// Track writes by live save, never by slot. A stale session finishing teardown
// must not clear the warning for the next pilot or poison a career with a run.
const failed = new WeakSet();
const listeners = new WeakMap();
export const saveFailed = save => failed.has(save);
export function watchSave(save, listener) {
    if (listener) listeners.set(save, listener);
    else listeners.delete(save);
}
export function reportSave(save, ok) {
    if (!save || failed.has(save) === !ok) return ok;
    if (ok) failed.delete(save);
    else failed.add(save);
    listeners.get(save)?.(ok);
    return ok;
}
