import { DRIFT_PAINT } from './driftHangar.js';
import { DRIFT_FINISH } from './driftRules.js';
import { PAINT_PALETTES, PAINT_PATTERNS } from '../paintDesign.js';

// One small integer in the reliable roster. Zero is the factory finish.
// Keep this order stable for saved preferences and the portrait sheets.
export const finishes = ['Naval', 'Surveyor', 'Ember', 'Glacier', 'Orchid'].map(name =>
    PAINT_PALETTES.find(p => p.name === name));
export const patterns = ['panels', 'stripes', 'blocks', 'asymmetric'].map(id =>
    PAINT_PATTERNS.find(p => p.id === id));
const designs = ['original', ...patterns.flatMap(({ id }) =>
    finishes.map(({ colors }) => ({ pattern: id, colors })))];

export const validPaint = id => Number.isInteger(id) && id >= 0 && id < designs.length;
export const matchPaint = id => id===DRIFT_FINISH ? DRIFT_PAINT.design : validPaint(id) ? designs[id] : 'original';
export const paintIndex = (palette, pattern) => 1 + pattern * finishes.length + palette;
export const paletteIndex = id => (id - 1) % finishes.length;
export const patternIndex = id => Math.floor((id - 1) / finishes.length);

const preference = 'wild-wild-space-match-paint-v1';
export function loadMatchPaint() {
    try {
        const id = Number(localStorage.getItem(preference));
        if (validPaint(id)) return id;
    } catch { /* Storage is optional in private sessions. */ }
    return 0;
}
export function saveMatchPaint(id) {
    try { localStorage.setItem(preference, String(id)); }
    catch { /* The room still retains the choice. */ }
}
