import { COMMODITIES, SHIPS } from '../data.js';
import { paintedPortrait } from './matchPaintView.js';
import { hullCardMaxima, renderHullCard } from '../hullCardView.js';
import { t } from '../i18n.js';
import { commodityIcon } from '../itemIcons.js';
import { OUTFIT_ITEMS } from '../outfitting.js';
import { formatCredits } from '../random.js';
import { driftShop } from './driftHangar.js';

const tabs = { ships: 'Ships', gear: 'Equipment', cargo: 'Cargo' };
const cargoArt = { cells: 'arms', circuits: 'electronics', core: 'machinery', cipher: 'luxuries', blackbox: 'scrap' };
const notes = {
    'beam-emitter': 'Instant beam pulses', 'pulse-cannon': 'Steady projectile fire', ripper: 'Wide spread at close range',
    'capacitor-bank': 'More energy storage', 'recovery-shield': 'Faster shield recovery', 'thrusters-mk2': 'Faster turns',
};

export function driftShopView(model, { html, literal, hardware, back }) {
    const h = model.hangar;
    const { hulls, equipment, cargo } = driftShop(h);
    const tab = Object.hasOwn(tabs, model.driftTab) ? model.driftTab : 'ships';
    const balance = html(formatCredits(h.credits));
    const nav = Object.entries(tabs).map(([id, name]) =>
        `<button type="button" class="match-button" data-match-action="drift-tab" data-match-id="${id}" aria-pressed="${tab === id}">${literal(name)}</button>`).join('');
    const trade = (type, id, label, slot, disabled = false) =>
        `<button type="button" class="match-button" data-match-action="drift-trade" data-type="${type}"${id ? ` data-match-id="${html(id)}"` : ''}${slot ? ` data-match-slot="${slot}"` : ''}${disabled ? ' disabled' : ''}>${html(label)}</button>`;
    let body, hint, footer = back(t('Back'));
    if (tab === 'ships') {
        const maxima = hullCardMaxima(hulls.map(hull => hull.id));
        const cards = hulls.map(hull => {
            const action = hull.equipped ? t('Flying') : hull.owned ? t('Fly ship') : t('Buy') + ' · ' + formatCredits(hull.price);
            const caption = hull.insured ? t('Insured') + ' · ' + action : action;
            return `<button type="button" class="run-offer run-hull-card${hull.equipped ? ' is-selected' : ''}"
                data-match-action="drift-trade" data-type="hull" data-match-id="${html(hull.id)}" aria-pressed="${hull.equipped}"${!hull.affordable || hull.equipped ? ' disabled' : ''}>
                ${renderHullCard(hull.id, { num: String, maxima, showMounts: false, portraitArt: paintedPortrait(hull.id, model.paint), caption })}</button>`;
        });
        body = `<div class="run-offers match-hulls">${cards.join('')}</div>`;
        hint = t('Hestia is insured. If you fail to extract, you lose any other ship you fly and all fitted upgrades.');
    } else if (tab === 'gear') {
        const row = item => {
            const active = item.equipped || (item.stock && !h.gear.guns);
            const label = item.stock ? t('Stock fit') : item.equipped ? t('Remove') : item.owned ? t('Fit') : t('Buy') + ' · ' + formatCredits(item.price);
            const fit = trade('equipment', item.equipped || item.stock ? null : item.id, label, item.slot,
                item.stock ? active : !item.affordable);
            const sale = item.count > Number(item.equipped) ? trade('sellEquipment', item.id, t('Sell') + ' · ' + formatCredits(item.salePrice)) : '';
            return `<div class="drift-item${active ? ' is-fitted' : ''}">${hardware(OUTFIT_ITEMS[item.id], 'drift-art')}
                <span><b>${literal(item.name)}${item.count ? ' ×' + item.count : ''}</b><small>${literal(notes[item.id])}</small></span>
                <div class="drift-trades">${fit}${sale}</div></div>`;
        };
        const group = (slot, title) => `<section class="match-gear-group"><h3>${literal(title)}</h3>
            ${equipment.filter(item => item.slot === slot).map(row).join('')}</section>`;
        body = `<div class="match-gear-pickers">${group('guns', 'First gun mount')}${group('utility', 'Utility mount')}</div>`;
        hint = t('Remove an upgrade to store it safely. Buying an upgrade fits it immediately.');
    } else {
        const rows = cargo.map(({ id, name, rarity, count, price }) => {
            const commodity = COMMODITIES[cargoArt[id]];
            const art = globalThis.navigator?.onLine === false ? commodityIcon(commodity, 'drift-art')
                : `<img class="drift-art" src="${html(commodity.image)}" alt="">`;
            return `<div class="drift-item" data-rarity="${rarity}">${art}
                <span><b>${literal(name)} ×${count}</b><small>${html(formatCredits(price))} × ${count}</small></span>
                ${trade('sell', id, t('Sell') + ' · ' + formatCredits(count * price))}</div>`;
        });
        body = rows.length ? rows.join('') : `<div class="drift-empty">${commodityIcon('electronics', 'drift-art')}<b>${literal('Cargo hold empty.')}</b></div>`;
        hint = rows.length ? t('Sell a stack or clear the hold. Your equipment stays in the hangar.')
            : t('Extract with salvage to stock your hold. Recovered upgrades go straight to Equipment.');
        const total = cargo.reduce((sum, item) => sum + item.count * item.price, 0);
        if (total) footer += trade('sellAll', null, t('Sell all') + ' · ' + formatCredits(total));
    }
    return {
        title: t('Drift hangar') + ' · ' + SHIPS[h.shipId].name,
        body: `<div class="drift-shop"><div class="drift-tabs">${nav}<strong>${balance}</strong></div>${body}</div>`,
        footer, hint,
    };
}
