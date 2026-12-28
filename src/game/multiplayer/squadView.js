import { arenaRunParts } from '../arenaRunView.js';
import { DECISION_STAGES, RUN_WAVES, isPendingDecision } from '../arenaRun.js';
import { arenaSite } from '../arenaSites.js';
import { SHIPS } from '../data.js';
import { getLanguage, t } from '../i18n.js';
import { uiIcon } from '../uiIcons.js';

// Squadron Run: the way in, the ready room and the scoreboard. The ready room
// mounts the solo preparation stages (arenaRunParts) beside a flight line of
// four berths. Every key uses data-match-action; run picks send `squad-run`
// with data-run-action, -value, -key and -index.
const SEATS = 4;
const formation = ['lancer', 'talon', 'blade', 'speedster'];

const present = pilot => pilot.connected !== false;
// The autopilot holds a seat until a pilot claims it and never holds up a launch.
const flying = pilot => present(pilot) && !pilot.away;
const leadOf = state => state.players.find(pilot => pilot.id === (state.hostId ?? 'host'));
const waveOf = index => RUN_WAVES[Math.max(0, Math.min(RUN_WAVES.length - 1, index ?? 0))];
const siteArt = site => `background-image:linear-gradient(0deg,#030b1af2 10%,#030b1a59 75%),url('./art/dock/arenas/${site}.webp')`;
const share = (value, max) => max > 0 ? Math.max(0, Math.min(100, value / max * 100)) : 0;

export function squadView(model, kit) {
    if (model.confirmLeave) return leaving(model, kit);
    if (model.screen === 'squad') return muster(model, kit);
    if (model.screen === 'lobby') return readyRoom(model, kit);
    return scoreboard(model, kit);
}

export const squadEntry = ({ literal }) => `<button type="button" class="squad-entry" data-match-action="squad">
    <strong>${literal('Squadron Run')}</strong><span>${literal('Arena Run · 2–4 pilots')} ›</span></button>`;

// ── the way in ──────────────────────────────────────────────────
function muster(model, { html, literal, button, back, hullArt }) {
    const resumeCard = saved => {
        const wave = waveOf(saved.wave);
        return `<button type="button" class="squad-resume" data-match-action="squad-resume"${saved.seed==null?'':' data-match-id="'+html(saved.seed)+'"'} style="${siteArt(html(wave.site))}"${model.busy ? ' disabled' : ''}>
        <small>${literal('Resume saved run')}</small>
        <strong>${html(t('Wave {wave} of {total}', { wave: saved.wave + 1, total: RUN_WAVES.length }))}${saved.hard ? ` <i class="run-hard">${literal('HARD')}</i>` : ''}</strong>
        <span>${literal(wave.name)} · ${html(t('{count} pilots', { count: saved.size }))}</span>
        ${saved.crew?`<span>${html(saved.crew)}</span>`:''}</button>`;
    };
    const recent=model.squadResume ? resumeCard(model.squadResume) : '';
    const resume=model.earlierSquads?.length ? recent+`<details class="squad-history" data-match-details="squad-history">
        <summary>${literal('Other saved runs')}</summary>${model.earlierSquads.map(resumeCard).join('')}</details>` : recent;
    return {
        title: t('Squadron Run'),
        body: `<div class="match-welcome squad-muster"><div class="squad-scene" aria-hidden="true">
                ${formation.map(id => hullArt(id, id === 'lancer' ? model.paint : 0)).join('')}
                <span>${literal('2–4 pilots')}</span></div>
            <div><p>${html(t('Fight through {total} waves together. Everyone picks their own ship and gear.', { total: RUN_WAVES.length }))}</p>
                ${resume}
                ${model.squadHard ? `<p class="squad-hard-terms"><b class="run-hard">${literal('HARD')}</b> ${literal('No revives. Smaller repairs between waves.')}</p>` : ''}
            </div></div>`,
        footer: back(t('Back')) + button('show-join', t('Join'), { disabled: model.busy })
            + (model.squadHard ? button('squad-hard', t('Host Hard Run'), { disabled: model.busy }) : '')
            + button('squad-host', t(model.squadResume ? 'Host new run' : 'Host run'), { primary: true, disabled: model.busy }),
    };
}

// ── the ready room ──────────────────────────────────────────────
function berth(pilot, { model, html, literal, hullArt }) {
    const own = pilot.id === model.localId;
    const here = present(pilot);
    const shipId = own && model.shop ? model.shop.player.shipId : pilot.starterShipId ?? pilot.shipId;
    const status = !here ? 'Left' : pilot.away ? 'Autopilot' : pilot.starterReady ? 'Ready' : 'Fitting out';
    const tag = own ? 'You' : pilot === leadOf(model.state) ? 'Host' : '';
    const hull = share(pilot.hull, pilot.maxHull);
    return `<li class="squad-berth${flying(pilot) && pilot.starterReady ? ' is-ready' : ''}${here && pilot.away ? ' is-away' : ''}${own ? ' is-self' : ''}${here ? '' : ' is-gone'}" data-key="${html(pilot.id)}">
        ${hullArt(shipId, pilot.paint)}
        <b title="${html(pilot.name)}">${html(pilot.name)}</b>
        <small>${html(SHIPS[shipId]?.name)}${tag ? ` · ${literal(tag)}` : ''}</small>
        <em>${literal(status)}</em>
        ${pilot.maxHull > 0 ? `<i class="squad-hull${hull < 35 ? ' is-low' : ''}" style="--v:${hull.toFixed(1)}%" title="${literal('HULL')} ${Math.round(hull)}%"></i>` : ''}</li>`;
}

function wingBerth(wingman, { html, literal, hullArt }) {
    const hull = share(wingman.hullFraction ?? 1, 1);
    return `<li class="squad-berth is-wing" data-key="${html(wingman.id)}">${hullArt(wingman.hullId)}
        <b>${html(wingman.name)}</b><small>${html(SHIPS[wingman.hullId]?.name)} · ${literal('Wingman')}</small>
        <i class="squad-hull${hull < 35 ? ' is-low' : ''}" style="--v:${hull.toFixed(1)}%" title="${literal('HULL')} ${Math.round(hull)}%"></i></li>`;
}

// The first open berth is the invitation. Its sheet covers the picks, never
// the flight line, and a pilot at the door never moves the cards underneath.
function openBerth(model, { html, literal, invitation }) {
    const code = !model.native && model.roomCode;
    const free = SEATS - model.state.players.filter(flying).length;
    return `<details class="squad-invite" data-match-details="squad-invite" data-key="invite">
        <summary><small>${literal(code ? 'Room code' : 'Open seat')}</small>
            <b${code ? ' data-match-room-code' : ''}>${code ? html(code) : literal('Invite')}</b>
            <span>${html(t('{count} open', { count: free }))}</span></summary>
        <section class="squad-sheet"><header><h3>${literal('Invite pilots')}</h3>
            <button type="button" class="sx-btn sx-btn-ghost" data-squad-close>${literal('Close')}</button></header>
            ${code ? `<p>${literal(model.listed ? 'Nearby pilots can request a seat. Others can enter the code under Join.' : 'Hidden from nearby pilots. Share the code with friends.')}</p>` : ''}
            ${invitation(model)}</section></details>`;
}

function flightLine(model, kit) {
    const { html, literal } = kit;
    const { state, host, shop } = model;
    const pilots = state.players;
    const wing = (shop?.arenaRun.wingmen ?? []).filter(wingman => wingman && wingman.alive !== false);
    const requests = host ? model.requests ?? [] : [];
    const seated = pilots.filter(flying).length;
    const inviting = host && !model.localOnly && seated < SEATS;
    const spare = Math.max(0, SEATS - pilots.length - wing.length - requests.length - (inviting ? 1 : 0));
    return `<aside class="squad-line" aria-label="${literal('Squadron')}"><ul>
        ${requests.map(({ id, name }) => `<li class="squad-door" data-key="request-${html(id)}" aria-live="polite">
            <small>${literal('Join request')}</small><b title="${html(name)}">${html(name)}</b>
            <button type="button" data-match-action="decline" data-match-id="${html(id)}" aria-label="${literal('Decline')}"><span>${literal('Decline')}</span></button>
            <button type="button" class="is-yes" data-match-action="approve" data-match-id="${html(id)}">${literal('Approve')}</button></li>`).join('')}
        ${pilots.map(pilot => berth(pilot, { model, ...kit })).join('')}
        ${wing.map(wingman => wingBerth(wingman, kit)).join('')}
        ${Array.from({ length: spare }, (_, i) => `<li class="squad-berth is-open" data-key="open-${i}"><small>${literal('Open seat')}</small></li>`).join('')}
        </ul>${inviting ? openBerth(model, kit) : ''}</aside>`;
}

function readyRoom(model, kit) {
    const { literal, readyMeter } = kit;
    const { state, shop, host, pilot, ui } = model;
    const pilots = state.players.filter(flying);
    const lead = leadOf(state);
    const ready = Boolean(pilot?.starterReady);
    const frame = {
        // The room keeps its nodes between updates; see patch().
        live: true, id: 'squad-run', title: t('Squadron Run'), paintShip: shop?.player.shipId, paintClosed: ready,
        meter: `${readyMeter(pilots, 'starterReady')}<b class="squad-clock" data-squad-clock role="timer" aria-label="${literal('Time to ready up')}"></b>`,
    };
    const leave = `<button type="button" class="sx-btn sx-btn-ghost run-leave" data-ui-command="multiplayer-back" aria-label="${literal('Leave room')}" title="${literal('Leave room')}">${uiIcon('back', 18)}</button>`;
    if (!shop) return { ...frame, footer: leave,
        body: `<div class="squad-board"><section class="squad-prep is-arriving" data-key="arriving"><p>${literal('Connecting to the host…')}</p></section>${flightLine(model, kit)}</div>` };
    const run = shop.arenaRun;
    const pending = isPendingDecision(shop);
    const wingPick = pending && DECISION_STAGES[run.wave].type !== 'hull';
    const waiting = pilots.filter(other => !other.starterReady);
    const hint = wingPick && !host ? t('{name} picks the wingman.', { name: lead?.name })
        : !ready ? ''
        : pilots.length < 2 ? t('A second pilot has to join before launch.')
        : waiting.length ? t('Waiting for {names}', { names: waiting.map(other => other.name).join(', ') })
        : host ? '' : t('Waiting for {name} to launch.', { name: lead?.name });
    // A readied fit is closed until the pilot stands down.
    const parts = arenaRunParts({ runFitOpen: ui?.runFitOpen && !ready, runMountId: ui?.runMountId, runFitNotice: ui?.runFitNotice },
        shop, { locked: !host, ready, more: run.extraPicks > 0 ? t('{count} more', { count: run.extraPicks }) : '', hint: hint ? `<span class="squad-hint">${kit.html(hint)}</span>` : '' });
    const armed = !pending && run.rewardChosen;
    const keys = armed ? `<button type="button" class="sx-btn squad-ready ${ready ? 'is-on' : 'sx-btn-primary'}" data-match-action="squad-ready" aria-pressed="${ready}">${ready ? '✓ ' : ''}${literal(ready ? 'Ready' : 'Ready up')}</button>
        ${host ? `<button type="button" class="sx-btn sx-btn-${ready ? 'primary' : 'secondary'} squad-start" data-match-action="squad-start"${state.canStart && !model.busy ? '' : ' disabled'}>${literal('LAUNCH')}</button>` : ''}` : '';
    return {
        ...frame,
        lead: parts.tally + parts.stage,
        body: `<div class="squad-board"><section class="squad-prep${ready ? ' is-ready' : ''}" data-run-view="${parts.view}" data-key="${[run.wave, run.openingPicks, run.extraPicks ?? 0, parts.view].join(':')}">
            ${parts.progress}<div class="run-scroll">${parts.notices}${parts.body}</div></section>${flightLine(model, kit)}</div>`,
        footer: `${leave}${parts.footer}${keys}`,
    };
}

// ── scoreboard ──────────────────────────────────────────────────
function scoreboard(model, { html, literal, button, back, hullArt, invitation }) {
    const { state, host, localId } = model;
    const ended = model.screen === 'ended';
    const wave = waveOf(state.wave);
    const num = new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: 0 });
    const ranked = [...state.players].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    const best = ended && ranked[0]?.score > 0 ? ranked[0].id : undefined;
    const card = pilot => {
        const shipId = pilot.shipId ?? pilot.starterShipId;
        const tag = !present(pilot) ? 'Left' : pilot.away ? 'Autopilot' : pilot.id === localId ? 'You' : pilot === leadOf(state) ? 'Host' : '';
        const bar = (name, value, max) => `<i class="squad-${name}${share(value, max) < 35 ? ' is-low' : ''}" style="--v:${share(value, max).toFixed(1)}%" title="${literal(name === 'hull' ? 'HULL' : 'SHIELD')} ${num.format(value ?? 0)}/${num.format(max ?? 0)}"></i>`;
        const stats = [['Damage', pilot.dealt], ['Kills', pilot.kills], ['Knockouts', pilot.knockouts],
            ...(state.settings.hard ? [] : [['Revives', pilot.revives]]), ['Waves flown', pilot.levels]];
        return `<article class="squad-card${pilot.id === localId ? ' is-self' : ''}${pilot.id === best ? ' is-best' : ''}${present(pilot) ? '' : ' is-gone'}">
            <figure>${hullArt(shipId, pilot.paint)}${ended ? '' : `<figcaption>${bar('shield', pilot.shield, pilot.maxShield)}${bar('hull', pilot.hull, pilot.maxHull)}</figcaption>`}</figure>
            <header><b title="${html(pilot.name)}">${html(pilot.name)}</b><small>${html(SHIPS[shipId]?.name)}${tag ? ` · ${literal(tag)}` : ''}</small></header>
            <strong>${num.format(pilot.score ?? 0)}<small>${literal('Score')}</small></strong>
            <dl>${stats.map(([label, value]) => `<div><dt>${literal(label)}</dt><dd${value ? '' : ' class="is-none"'}>${num.format(Math.round(value ?? 0))}</dd></div>`).join('')}</dl></article>`;
    };
    const title = ended ? t(state.won ? 'Run complete' : 'Run ended') : t(wave.name);
    const count = ended ? state.cleared ?? 0 : (state.wave ?? 0) + 1;
    return {
        title: t(ended ? 'Squadron Run' : 'Scoreboard'),
        body: `<div class="match-banner squad-banner${ended && !state.won ? ' is-lost' : ''}"><img class="match-panorama" alt="" src="./art/dock/arenas/${html(wave.site)}.webp">
                <div><small>${literal(arenaSite(wave.site).name)}${state.settings.hard ? ` <i class="run-hard">${literal('HARD')}</i>` : ''}</small><p class="match-result">${html(title)}</p></div>
                <p class="squad-count"><small>${literal(ended ? 'Waves cleared' : 'Wave')}</small><b>${String(count).padStart(2, '0')}<i>/${RUN_WAVES.length}</i></b></p></div>
            <div class="squad-cards" style="--pilots:${ranked.length}">${ranked.map(card).join('')}</div>
            ${!ended && host && state.players.some(pilot => pilot.away) ? invitation(model) : ''}`,
        footer: ended ? back(t('Leave room')) + (host ? button('rematch', t('New run'), { primary: true, disabled: model.busy })
                : `<span class="squad-hint">${literal('Waiting for the host to return to the lobby.')}</span>`)
            : button('leave', t('Leave room')) + back(t('Resume flight')),
    };
}

function leaving(model, { html, button }) {
    const { host, state } = model;
    const text = !host ? t('Leave the squadron? The autopilot takes over your ship.')
        : state.wave > 0 ? t('Close the room for everyone? You can resume from wave {wave}.', { wave: state.wave + 1 })
        : t('Close the room for everyone? The run ends here.');
    return { title: t(host ? 'Close room' : 'Leave room'), body: `<p>${html(text)}</p>`,
        footer: button('squad-forfeit', t(host ? 'Close room' : 'Leave room')) + button('squad-stay', t('Keep flying'), { primary: true }) };
}

// Pilots ready up and swap gear while others are choosing. Update the room in
// place so a tap, a scrolled card, an open sheet or keyboard focus survives.
export function patch(target, markup) {
    const template = document.createElement('template');
    template.innerHTML = markup;
    patchChildren(target, template.content);
}

const keyOf = node => node.dataset?.key;
const isQr = node => Boolean(node.classList?.contains('match-qr'));

function patchChildren(from, to) {
    const wanted = new Set([...to.children].map(keyOf)), nodes = [...to.childNodes];
    nodes.forEach((node, index) => {
        const key = keyOf(node);
        let have = from.childNodes[index];
        if (key !== undefined && keyOf(have ?? node) !== key) {
            const kept = [...from.children].find(child => keyOf(child) === key);
            if (kept) {
                from.insertBefore(kept, have ?? null);
                have = kept;
            }
        }
        if (!have) return from.append(node);
        if (have.nodeName !== node.nodeName || keyOf(have) !== key || isQr(have) !== isQr(node)) {
            // A keyed neighbour may still be wanted further down.
            return keyOf(have) !== undefined && wanted.has(keyOf(have)) ? from.insertBefore(node, have) : have.replaceWith(node);
        }
        if (node.nodeType !== Node.ELEMENT_NODE) {
            if (have.data !== node.data) have.data = node.data;
        } else if (!isQr(have) && !have.isEqualNode(node)) {
            for (const { name } of [...have.attributes])
                if (!node.hasAttribute(name) && name !== 'open') have.removeAttribute(name);
            for (const { name, value } of node.attributes)
                if (have.getAttribute(name) !== value && name !== 'open') have.setAttribute(name, value);
            patchChildren(have, node);
            if (have.matches('input, textarea') && have.value !== node.value) have.value = node.value;
        }
    });
    // Nodes move out of the template as they are used, so count them up front.
    while (from.childNodes.length > nodes.length) from.lastChild.remove();
}
