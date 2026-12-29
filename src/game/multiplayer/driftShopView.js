import { COMMODITIES, SHIPS } from '../data.js';
import { paintedPortrait } from './matchPaintView.js';
import { hullCardMaxima, renderHullCard } from '../hullCardView.js';
import { t } from '../i18n.js';
import { commodityIcon } from '../itemIcons.js';
import { OUTFIT_ITEMS } from '../outfitting.js';
import { formatCredits } from '../random.js';
import { uiIcon } from '../uiIcons.js';
import { DRIFT_PAINT, driftShop } from './driftHangar.js';

const tabs = { ships: ['Ships', 'shipyard'], gear: ['Equipment', 'equipment'], cargo: ['Cargo', 'cargo'], chart: ['Chart', 'map'] };
const cargoArt = { cells: 'arms', circuits: 'electronics', core: 'machinery', cipher: 'luxuries', blackbox: 'scrap', prototype:'electronics', bullion:'gold' };
const toolArt = { decoy: 'radar-decoy', repair: 'repair-drone', array:'radar-mk2' };
const notes = {
    'beam-emitter': 'Instant beam pulses', 'pulse-cannon': 'Steady projectile fire', ripper: 'Wide spread at close range',
    'capacitor-bank': 'More energy storage', 'recovery-shield': 'Faster shield recovery', 'thrusters-mk2': 'Faster turns',
    decoy: 'False contact, one launch', repair: 'Hull patch, one charge', array:'20 s of long-range scanning without a pulse',
};
const noteDetail = {
    band:'Recognise recorded distress calls before you approach.',
    lock:'Start each raid with the instructions for opening the carrier bay.',
    iff:'Sentries need an extra 1.3 seconds to lock on to you.',
};
const charts = { wreck: ['Major wrecks', 'salvage'], pocket: ['Frigate pockets', 'shipyard'], exit: ['Emergency exits', 'flight'], file: ['Field notes','map'] };

// Baked by tools/icons/driftLivery.mjs. Empty offline, like the match paint
// sheets, so callers fall back to the hull plan.
export function driftPaintPortrait(shipId) {
    if (globalThis.navigator?.onLine === false || !Object.hasOwn(SHIPS, shipId)) return '';
    return `<img class="match-ship match-painted" data-paint-id="${DRIFT_PAINT.id}" alt="" aria-hidden="true" src="./art/dock/paint/${shipId}-${DRIFT_PAINT.id}.webp">`;
}

export function driftShopView(model, { html, literal, hardware, back }) {
    const h = model.hangar;
    const { hulls, equipment, tools, cargo, paint, intel } = driftShop(h);
    const tab = Object.hasOwn(tabs, model.driftTab) ? model.driftTab : 'ships';
    const nav = Object.entries(tabs).map(([id, [name, icon]]) =>
        `<button type="button" class="match-button" data-match-action="drift-tab" data-match-id="${id}" aria-pressed="${tab === id}">${uiIcon(icon, 16)}<span>${literal(name)}</span></button>`).join('');
    const trade = (type, id, label, { slot, disabled = false, primary = false } = {}) =>
        `<button type="button" class="match-button${primary ? ' match-primary' : ''}" data-match-action="drift-trade" data-type="${type}"${id ? ` data-match-id="${html(id)}"` : ''}${slot ? ` data-match-slot="${slot}"` : ''}${disabled ? ' disabled' : ''}>${html(label)}</button>`;
    const buyLabel = price => t('Buy') + ' · ' + formatCredits(price);
    const sellLabel = price => t('Sell') + ' · ' + formatCredits(price);
    const goodsIcon = (id, cls) => commodityIcon(COMMODITIES[cargoArt[id]], cls);

    // Every line of a build shows stock over need. Credits join only when short.
    const needs = ({ parts, price, owned, stock }) => {
        if (owned || stock) return '';
        const lines = parts.map(({ id, name, have, need }) => ({ icon: goodsIcon(id, 'drift-part-art'), name: literal(name),
            met: have >= need, count: `${Math.min(have, need)}/${need}` }));
        if (h.credits < price) lines.push({ icon: uiIcon('credits', 14), name: '', met: false,
            count: `${html(formatCredits(h.credits))} / ${html(formatCredits(price))}` });
        return lines.length ? `<span class="drift-parts">${lines.map(line =>
            `<i data-met="${line.met}">${line.icon}${line.name ? `<em>${line.name}</em>` : ''}<b>${line.count}</b></i>`).join('')}</span>` : '';
    };

    let body, hint, footer = back(t('Back'));
    if (tab === 'ships') {
        const maxima = hullCardMaxima(hulls.map(hull => hull.id));
        const cards = hulls.map(hull => {
            const action = hull.equipped ? t('Flying') : hull.owned ? t('Fly ship') : buyLabel(hull.price);
            const caption = hull.insured ? t('Insured') + ' · ' + action : action;
            const portraitArt = paint.equipped ? driftPaintPortrait(hull.id) : paintedPortrait(hull.id, model.paint);
            return `<button type="button" class="run-offer run-hull-card${hull.equipped ? ' is-selected' : ''}${hull.affordable ? '' : ' is-short'}"
                data-match-action="drift-trade" data-type="hull" data-match-id="${html(hull.id)}" aria-pressed="${hull.equipped}"${!hull.affordable || hull.equipped ? ' disabled' : ''}>
                ${renderHullCard(hull.id, { num: String, maxima, showMounts: false, portraitArt, caption })}${needs(hull)}</button>`;
        });
        const pips = Array.from({ length: paint.boxes }, (_, i) => `<i data-met="${i < paint.have}">${goodsIcon('blackbox', '')}</i>`).join('');
        const livery = `<section class="drift-livery${paint.equipped ? ' is-fitted' : ''}" data-unlocked="${paint.unlocked}">
            <span class="drift-livery-art">${driftPaintPortrait(h.shipId)}</span>
            <div><small>${literal('Exclusive livery')}</small><b>${literal(paint.name)}</b></div>
            <div class="drift-boxes" role="img" aria-label="${html(t('Black Boxes'))} ${paint.have}/${paint.boxes}">${pips}<b>${paint.have}/${paint.boxes}</b></div>
            ${paint.unlocked ? trade('paint', paint.equipped ? null : paint.id, t(paint.equipped ? 'Factory finish' : 'Apply paint')) : ''}</section>`;
        body = `<div class="run-offers match-hulls">${cards.join('')}</div>${livery}`;
        hint = t('Hestia is insured. If you fail to extract, you lose any other ship you fly and everything fitted to it.');
    } else if (tab === 'gear') {
        const row = (art, item, active, fit, sale = '') => `<div class="drift-item${active ? ' is-fitted' : ''}">${hardware(OUTFIT_ITEMS[art], 'drift-art')}
            <span><b>${literal(item.name)}${item.count ? ' ×' + item.count : ''}</b><small>${literal(notes[item.id])}</small>${needs({ parts: [], ...item })}</span>
            <div class="drift-trades">${fit}${sale}</div></div>`;
        const gear = item => {
            const active = item.equipped || (item.stock && !h.gear.guns);
            const label = item.stock ? t('Stock fit') : item.equipped ? t('Remove') : item.owned ? t('Fit') : buyLabel(item.price);
            const fit = trade('equipment', item.equipped || item.stock ? null : item.id, label,
                { slot: item.slot, disabled: item.stock ? active : !item.affordable });
            const sale = item.count > Number(item.equipped) ? trade('sellEquipment', item.id, sellLabel(item.salePrice)) : '';
            return row(item.id, item, active, fit, sale);
        };
        const tool = item => row(toolArt[item.id], item, item.equipped, trade('tool', item.equipped ? null : item.id,
            item.equipped ? t('Remove') : item.owned ? t('Fit') : item.part ? t(item.affordable?'Fit prototype':'Prototype required') : buyLabel(item.price), { disabled: !item.affordable }));
        const group = (title, rows, cls = '') => `<section class="match-gear-group${cls}"><h3>${literal(title)}</h3>${rows.join('')}</section>`;
        const slot = id => equipment.filter(item => item.slot === id).map(gear);
        body = `<div class="match-gear-pickers">${group('First gun mount', slot('guns'))}${group('Utility mount', slot('utility'))}
            ${group('Raid tool', tools.map(tool), ' drift-tools')}</div>`;
        hint = t('Purchases are fitted immediately. Anything left in the hangar is safe. A raid tool works once.');
    } else if (tab === 'cargo') {
        const rows = cargo.map(({ id, name, rarity, count, price, kept, uses }) => {
            const commodity = COMMODITIES[cargoArt[id]];
            const art = globalThis.navigator?.onLine === false ? commodityIcon(commodity, 'drift-art')
                : `<img class="drift-art" src="${html(commodity.image)}" alt="">`;
            const builds = uses.length ? `<small class="drift-uses">${uiIcon('equipment', 13)}${html(uses.map(use => t(use)).join(' · '))}</small>` : '';
            return `<div class="drift-item" data-rarity="${rarity}">${art}
                <span><b>${literal(name)} ×${count}</b>${builds}</span>
                ${kept ? `<em class="drift-kept">${html(t('{count} reserved', { count: kept }))}</em>` : ''}
                ${trade('sell', id, t('Sell') + ' · ' + (count > 1 ? '1 × ' : '') + formatCredits(price))}</div>`;
        });
        body = rows.length ? `<div class="drift-hold">${rows.join('')}</div>` : `<div class="drift-empty">${commodityIcon('electronics', 'drift-art')}<b>${literal('Cargo hold empty.')}</b></div>`;
        hint = rows.length ? t('Selling spares keeps the components reserved for your next build.')
            : t('Extract with salvage to stock your hold. Recovered upgrades go straight to Equipment.');
        const total = cargo.reduce((sum, item) => sum + item.spare * item.price, 0);
        if (total) footer += trade('sellSpares', null, t('Sell spares') + ' · ' + formatCredits(total), { primary: true });
    } else {
        const known = intel.filter(place => place.known).length;
        const group = ([id, [title, icon]]) => `<section class="drift-chart-group" data-group="${id}"><h3>${literal(title)}</h3>
            ${intel.filter(place => place.group === id).map(place => `<p data-known="${place.known}">${uiIcon(icon, 18)}
                <span>${literal(place.known ? place.name : id==='file'?'Unknown':'Uncharted')}${place.known && noteDetail[place.id]?`<small>${literal(noteDetail[place.id])}</small>`:''}</span></p>`).join('')}</section>`;
        body = `<div class="drift-chart"><header><b>${literal('Mourning Line')}</b>
            <strong>${html(t('{count} of {total} charted', { count: known, total: intel.length }))}</strong></header>
            <div>${Object.entries(charts).map(group).join('')}</div></div>`;
        hint = t('These records survive the loss of your ship. Wrecks and exits move between raids.');
    }
    return {
        title: t('Drift hangar') + ' · ' + SHIPS[h.shipId].name,
        body: `<div class="drift-shop"><div class="drift-tabs">${nav}<strong>${html(formatCredits(h.credits))}</strong></div>${body}</div>`,
        footer, hint,
    };
}
