import { SHIPS } from '../data.js';
import { pilotPaintDesign } from '../paintDesign.js';
import { t } from '../i18n.js';
import { finishes, patterns, paletteIndex, patternIndex, paintIndex, matchPaint, validPaint } from './matchPaint.js';

// One sheet per hull. A viewBox crops the same baked showroom angle at every
// UI size, without stretching narrow fighters or starting a renderer per row.
export function paintedPortrait(shipId, id) {
    if (!id || !validPaint(id) || !Object.hasOwn(SHIPS, shipId) || globalThis.navigator?.onLine === false) return '';
    return `<svg class="match-ship match-painted" data-paint-id="${id}" aria-hidden="true"
        viewBox="0 0 144 100">
        <svg width="144" height="100" overflow="hidden"><image x="${-144 * paletteIndex(id)}" y="${-100 * patternIndex(id)}"
            width="720" height="400" href="./art/dock/paint/${shipId}.webp"/></svg></svg>`;
}

const swatch = palette => `<span class="match-swatch" aria-hidden="true">${palette.colors.map(color =>
    `<i style="background:${color}"></i>`).join('')}</span>`;

export function paintEntry(id,shipId) {
    const palette = finishes[paletteIndex(id)] ?? pilotPaintDesign('original',shipId) ?? finishes[0];
    return `<button class="match-paint-entry" data-match-action="paint-open">
        ${swatch(palette)}${t('Hull paint')} <span>›</span></button>`;
}

export function paintView({ shipId, draft }, { button, back, html }) {
    const palette = draft ? paletteIndex(draft) : 0;
    const pattern = draft ? patternIndex(draft) : 0;
    const choice = (key, id, label, content, active) =>
        `<button data-match-action="paint-select" data-match-id="${id}" data-choice="${key}"
            aria-pressed="${active}" aria-label="${html(label)}" title="${html(label)}">${content}</button>`;
    const palettes = finishes.map((p, i) => choice('color'+i, paintIndex(i, pattern), t(p.name), swatch(p), !!draft && i === palette));
    const layouts = patterns.map((p, i) => {
        const id = paintIndex(palette, i);
        return choice('layout'+i, id, t(p.name), paintedPortrait(shipId, id) + `<span>${html(t(p.name))}</span>`, !!draft && i === pattern);
    });
    const label = draft ? t(finishes[palette].name) : t('Factory finish');
    const controls = `<strong aria-live="polite">${html(label)}</strong>
        <div class="match-swatches">${palettes.join('')}</div>
        <div class="match-patterns">${layouts.join('')}</div>`;
    return {
        controls,
        title: t('Hull paint') + ' · ' + SHIPS[shipId].name,
        body: `<div class="match-paint-bay">
            <section class="match-paint-stage" aria-label="${html(t('Paint preview'))}">
                <div data-repaint-preview></div><small>↔ ${html(t('Drag to rotate'))}</small>
            </section>
            <div class="match-paint-controls">${controls}</div></div>`,
        footer: back(t('Back')) + choice('factory', 0, t('Factory finish'), html(t('Factory finish')), !draft)
            + button('paint-apply', t('Apply paint'), { primary: true }),
    };
}

// Keep the canvas and its current inspection angle through roster updates.
// An import resolving after launch must never create a second WebGL context.
export async function syncPaintPreview(view, bay) {
    const stage = view.panel.querySelector('[data-repaint-preview]');
    if (!stage || !bay) {
        view.paintPreview?.dispose();
        view.paintPreview = undefined;
        return;
    }
    const variant = SHIPS[bay.shipId].variant;
    const paint = matchPaint(bay.draft);
    try {
        if (view.paintPreview?.variant !== variant) {
            view.paintPreview?.dispose();
            view.paintPreview = undefined;
            const { ShipPreview } = await import('../shipPreview.js');
            if (!stage.isConnected || view.paintPreview) return;
            view.paintPreview = new ShipPreview(stage, variant, { hangar:true, paintPreview:true, paint:matchPaint(bay.draft) });
        } else {
            const preview = view.paintPreview;
            if (preview.options.paint !== paint) await preview.setPaint(paint);
        }
    } catch (error) {
        if (!stage.isConnected) return;
        console.warn('Paint preview unavailable', error);
        stage.textContent = t('Ship preview unavailable');
    }
}
