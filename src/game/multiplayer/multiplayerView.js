import { isFreeForAll, pilotLimit, TEAM_SIZES } from './matchCapacity.js';
import { defaultRole, isQuickMode, MATCH_ROLES, QUICK_KILL_POINTS, QUICK_RESPAWN_SECONDS } from './matchRoles.js';
import {internetOffer,roomCodeFrom,roomTokenFromUrl} from './peerSignal.js';
import {lossReport} from '../combatFeedback.js';
import { paintedPortrait, paintEntry, paintView, syncPaintPreview } from './matchPaintView.js';
import { piratePortrait } from '../paintDesign.js';
import { driftPaintPortrait, driftShopView } from './driftShopView.js';
import { dispatch } from './driftDispatch.js';
import { DRIFT_CARGO, DRIFT_INTEL, DRIFT_TOOLS } from './driftHangar.js';
import { cargoValue, DRIFT_FINISH, RAID_MINUTES } from './driftRules.js';
import { driftChartView, driftDebrief } from './driftChartView.js';
import { WEAPONS, LAUNCHERS } from '../weapons.js';
import { ARENA_SITES } from '../arenaSites.js';
import { runShipTotals } from '../equipmentStatPresentation.js';
import { SHIPS } from '../data.js';
import { hullCardMaxima, renderHullCard } from '../hullCardView.js';
import { getLanguage, t } from '../i18n.js';
import { equipmentIcon, dockEquipmentIcon } from '../itemIcons.js';
import { OUTFIT_ITEMS } from '../outfitting.js';
import { formatCredits } from '../random.js';
import { BOT_CHARACTERS, BOT_SEATS, BOT_DIFFICULTIES, BOT_DIFFICULTY_LABELS } from './botProfiles.js';
import { multiplayerKillPoints, starterMultiplayerFit, STARTER_GEAR } from './matchShop.js';
import { MULTIPLAYER_STARTER_IDS } from './pilotFitting.js';
import { patch, squadEntry, squadView } from './squadView.js';

const html = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const unavailable = condition => condition ? ' disabled' : '';
const button = (action, label, { primary = false, disabled = false } = {}) => `<button type="button" data-match-action="${action}" class="match-button${primary ? ' match-primary' : ''}"${unavailable(disabled)}>${html(label)}</button>`;
const back = label => `<button type="button" class="match-button" data-ui-command="multiplayer-back">${html(label)}</button>`;
const literal = label => html(t(label));
const starterMaxima = hullCardMaxima(MULTIPLAYER_STARTER_IDS);
const gearNote = {
    'beam-emitter': 'Instant beam pulses', 'pulse-cannon': 'Steady projectile fire', 'ripper': 'Wide spread at close range',
    'capacitor-bank': 'More energy storage',
    'recovery-shield': 'Faster shield recovery', 'thrusters-mk2': 'Faster turns',
};

export function matchClock(seconds = 0) {
    const total = Math.max(0, Math.ceil(seconds - 1e-6));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

const teamLabel = team => team === 'red' ? t('Red team') : t('Blue team');

// Short lists turn in place. The longer arena list opens the full chart.
function dial(key, label, value, options, { id, disabled = false, compact = false } = {}) {
    const index = options.findIndex(([v]) => v === value);
    const current = options[index]?.[1] ?? t('Choose team');
    const next = options[(index + 1) % options.length][0];
    return `<button type="button" class="match-dial" data-match-setting="${key}" value="${html(value)}"
        ${id ? `data-match-id="${html(id)}"` : ''} data-setting-next="${html(next)}"
        aria-label="${html(label + ' · ' + current)}"${unavailable(disabled)}>
        ${compact ? '' : `<small>${html(label)}</small>`}<b>${html(current)}</b></button>`;
}

const hullArt = (id, paint, pirate = false) => (paint===DRIFT_FINISH?driftPaintPortrait(id):paintedPortrait(id, paint)) || (Object.hasOwn(SHIPS, id) && globalThis.navigator?.onLine !== false
    ? `<img class="match-ship" src="./art/dock/hulls/${html(pirate ? piratePortrait(id) : id)}.webp" alt="">` : '');
const hardware = (item, cls) => (globalThis.navigator?.onLine === false ? equipmentIcon : dockEquipmentIcon)(item, cls);

function roster(model, score = false) {
    const { state, localId, host } = model;
    const rows = score ? state.standings.players : state.players;
    const teams = !isFreeForAll(state.settings.mode);
    const extraction = state.settings.mode === 'blackbox';
    const header = score
        ? ['Kills', 'Deaths', ...(teams ? ['Assists / Saves'] : []), extraction ? 'Deliveries' : 'Points']
            .map(label => `<th class="match-stat">${literal(label)}</th>`).join('')
        : `<th>${literal('Loadout')}</th><th>${literal('pts / kill')}</th>`;
    const body = rows.map(pilot => {
        const editBot = !score && host && pilot.bot;
        const suffix = pilot.away?t('Autopilot'):pilot.bot ? editBot ? t(BOT_CHARACTERS[pilot.bot.characterId].style)
            : t('Bot') + ' · ' + t(BOT_DIFFICULTY_LABELS[pilot.bot.difficulty])
            : pilot.id === localId ? t('You') : pilot.id === state.hostId ? t('Host') : '';
        const voted = score && state.hasEnoughPilots && pilot.connected && pilot.again;
        const name = `<td><b title="${html(pilot.name)}">${html(pilot.name)}</b>
            ${voted ? `<span class="match-vote" role="img" aria-label="${literal('Ready')}">✓</span>` : ''}
            ${suffix ? `<small${pilot.bot ? ' class="match-bot-note"' : ''}>${html(suffix)}</small>` : ''}
            ${pilot.connected ? '' : `<small>${literal('Left')}</small>`}</td>`;
        let team = '';
        if (teams) {
            const canAssign = !score && (editBot || pilot.id === localId);
            const choices = ['red', 'blue'].filter(color => pilot.team === color || rows.filter(p => p.connected && p.team === color).length < state.settings.teamSize);
            const teamKey = canAssign && choices.length ? dial(editBot ? 'bot-team' : 'team', t('{name} team', { name: pilot.name }),
                pilot.team ?? '', [...choices.map(color => [color, teamLabel(color)]), ['', t('Choose team')]], { id: pilot.id, compact: true })
                : pilot.team ? html(teamLabel(pilot.team)) : '—';
            team = `<td class="match-team ${html(pilot.team)}">${teamKey}</td>`;
        }
        const pirate = pilot.bot && (!model.pilot?.team || pilot.team !== model.pilot.team);
        const hull = `<td class="match-pilot-hull">${hullArt(pilot.shipId, pilot.paint, pirate)}<span>${html(SHIPS[pilot.shipId]?.name)}</span></td>`;
        const row = `<tr class="${pilot.id === localId ? 'is-self' : ''}">${name}${team}${hull}`;
        if (score) return `${row}<td class="match-stat">${html(pilot.kills)}</td><td class="match-stat">${html(pilot.deaths)}</td>
            ${teams ? `<td class="match-stat">${html(pilot.assists)} / ${html(pilot.saves)}</td>` : ''}
            <td class="match-stat"><strong>${html(extraction ? pilot.deliveries : pilot.score)}</strong></td></tr>`;
        const controls = editBot ? dial('bot-difficulty', t('{name} difficulty', {name:pilot.name}), pilot.bot.difficulty,
            BOT_DIFFICULTIES.map(v => [v, t(BOT_DIFFICULTY_LABELS[v])]), {id:pilot.id,compact:true})
            : pilot.id === localId && pilot.roleId && !pilot.starterReady ? literal('Pick a role')
            : pilot.id === localId ? `<button class="match-ready-toggle" data-match-action="toggle-ready" aria-pressed="${pilot.starterReady}">${pilot.starterReady ? '✓ ' : ''}${literal(pilot.starterReady ? 'Ready' : 'Ready up')}</button>`
            : literal(pilot.starterReady ? 'Ready' : 'Unconfirmed');
        const remove = editBot ? `<button type="button" class="match-remove" data-match-action="remove-bot" data-match-id="${html(pilot.id)}" aria-label="${html(t('Remove {name}', {name:pilot.name}))}">×</button>` : '';
        return `${row}<td class="${pilot.starterReady ? 'match-ready' : ''}">${controls}</td><td>${html(pilot.pointsPerKill)}${remove}</td></tr>`;
    }).join('');
    const totals = score && model.screen === 'shop' ? teamTotals(state) : '';
    return `${totals}<table class="match-table"><thead><tr><th>${literal('Pilot')}</th>${teams ? `<th>${literal('Team')}</th>` : ''}<th>${literal('Hull')}</th>${header}</tr></thead><tbody>${body}</tbody></table>`;
}

function sitePlate(id, attrs) {
    const site = ARENA_SITES[id];
    return `<button type="button" class="match-site" ${attrs} style="background-image:url('./art/dock/arenas/${html(id)}.webp')">
        <span><small>${literal(site.place)}</small><b>${literal(site.name)}</b></span></button>`;
}

function siteChart(model) {
    const active = model.state.settings.siteId;
    return {
        title: t('Choose an arena'),
        body: `<div class="match-site-list">${Object.keys(ARENA_SITES).map(id => sitePlate(id,
            `data-setting-value="${html(id)}" aria-pressed="${id === active}" title="${literal(ARENA_SITES[id].tip)}"`)).join('')}</div>`,
        footer: back(t('Back to lobby')),
    };
}

function formats(model) {
    const { mode, teamSize } = model.state.settings;
    const active = isQuickMode(mode) ? mode : 'ffa';
    const choices = [['ffa', 'Classic'], ['quick-dm', 'Deathmatch'], ['quick-tdm', 'Team deathmatch']];
    const sizes = isFreeForAll(mode) ? '' : `<div class="match-sizes" role="group" aria-label="${literal('Team size')}">
        ${TEAM_SIZES.map(n => `<button type="button" data-match-setting="teamSize" data-setting-next="${n}" value="${n}"
            aria-pressed="${teamSize === n}"${unavailable(!model.host || n === teamSize || n * 2 < model.state.players.length)}>${n}v${n}</button>`).join('')}
        </div>`;
    return `<div class="match-formats" role="group" aria-label="${literal('Mode')}">${choices.map(([id, name]) =>
        `<button type="button" data-match-action="format" data-match-id="${id}" aria-pressed="${active === id}"
            ${unavailable(!model.host || active === id)}>${literal(name)}${isQuickMode(id) ? ' <small>II</small>' : ''}</button>`).join('')}${sizes}</div>`;
}

function roleCards({ pilot }) {
    return `<div class="match-roles">${Object.entries(MATCH_ROLES).map(([id, role]) => {
        const selected = pilot.roleId === id && pilot.starterReady;
        const range = WEAPONS[OUTFIT_ITEMS[role.gun].weaponId].range;
        return `<button type="button" data-match-action="role" data-match-id="${id}" aria-pressed="${selected}">
            ${hullArt(role.shipId, pilot.paint)}
            <span><small>${selected ? '✓ ' : ''}${html(SHIPS[role.shipId].name)} · II</small>
            <b>${literal(role.name)}</b><em>${literal(role.hint)}</em>
            <small>${literal(role.weapon)} · ${range} km</small></span></button>`;
    }).join('')}</div>`;
}

function settings(model) {
    const { mode, siteId, durationMinutes, friendlyFire } = model.state.settings;
    const lock = { disabled: !model.host };
    return `<div class="match-settings">
        ${sitePlate(siteId, `data-match-setting="siteId" value="${html(siteId)}" aria-label="${literal('Choose an arena')} · ${literal(ARENA_SITES[siteId].name)}"${unavailable(!model.host)}`)}
        ${isQuickMode(mode) ? '' : dial('mode', t('Mode'), mode, [['ffa',t('Free-for-all')],['teams',t('Team deathmatch')],['blackbox',t('Black Box')]],lock)}
        ${mode==='blackbox'?'<strong class="box-goal">'+literal('First to 3')+'</strong>':dial('durationMinutes', t('Round length'), durationMinutes, [5,10].map(minutes => [minutes,t('{minutes} min',{minutes})]),lock)}
        ${mode==='blackbox'?'<p class="box-brief">'+literal('Shoot the case. Scoop the recorder. Fly through your team’s gate without boost.')+'</p>':''}
        ${!isQuickMode(mode) && !isFreeForAll(mode) ? dial('friendlyFire', t('Friendly fire'), friendlyFire, [[false,t('Off')],[true,t('On')]],lock) : ''}
    </div>`;
}

const output = (key, label, value) => `<label class="match-field">${literal(label)}<input data-match-copy="${key}" type="text" value="${html(value)}" readonly></label>${button('copy-' + key, t('Copy'))}${globalThis.navigator?.share?button('share-'+key,t('Share')):''}${key==='room'?button('qr',t('QR code')):''}`;

// The code leads the lobby so a phone host sees it without scrolling.
function roomCode(model) {
    if (!model.host || model.native || model.localOnly || !model.roomCode || model.state.players.length >= pilotLimit(model.state.settings)) return '';
    return `<div class="match-room-code"><span>${literal('Room code')}</span><b data-match-room-code>${html(model.roomCode)}</b>
        <p>${literal(model.listed ? 'Nearby pilots can request a seat. Others can enter the code under Join.' : 'Hidden from nearby pilots. Share the code with friends.')}</p></div>`;
}

function invitation(model) {
    const hasSeat = model.state.players.length < pilotLimit(model.state.settings);
    if (!model.host || (!hasSeat && !model.state.players.some(p=>p.away)) || model.localOnly) return '';
    const codes = model.invite ? `<div class="match-code-row">${output('invite', model.inviteUrl?'Internet invite':'Invite code', model.inviteUrl || model.invite)}</div>
        <label class="match-field">${literal('Reply code')}<textarea data-match-field="reply" rows="2" autocapitalize="off" autocorrect="off" spellcheck="false">${html(model.reply)}</textarea></label>
        <div class="match-actions">${button('accept-reply', t('Connect pilot'), { primary: true, disabled: model.busy })}${button('cancel-invite', t('Cancel invite'), { disabled: model.busy })}</div>`
        : button('make-invite', t(model.native ? 'Invite browser player' : 'Create invite code'), { disabled: model.busy });
    if (model.native) {
        const nearby = literal(model.nativeHosting
            ? 'Pilots with the app can join through Find rooms on this Wi-Fi.'
            : 'Opening this room on the local network…');
        if (typeof RTCPeerConnection !== 'function') return `<p>${nearby}</p>`;
        return `<section class="match-browser-invite">
            ${model.invite ? `<p>${literal('Send this code to one pilot. They paste it under Multiplayer → Join on the website. Paste their reply below.')}</p>`
                : `<span>${nearby}</span>`}${codes}
        </section>`;
    }
    return `<section class="match-invite">
        ${model.roomUrl ? `<div class="match-code-row">${output('room', 'Room link', model.roomUrl)}</div>${model.qr?'<div class="match-qr"></div>':''}` : ''}
        ${!model.invite||model.inviteUrl?`<details data-match-details="internet"${model.inviteUrl?' open':''}><summary>${literal('Invite over the internet')}</summary>
          <p>${literal(model.inviteUrl?'Send this private link to one pilot. Paste their reply here within five minutes.':'Both pilots use Google STUN to find a direct route and share network addresses. Some networks block direct play.')}</p>
          ${model.inviteUrl?codes:button('make-internet',t('Create private link'),{disabled:model.busy})}</details>`:''}
        ${model.inviteUrl?'':`<details data-match-details="manual"${model.invite ? ' open' : ''}><summary>${literal('Invite with codes')}</summary>
        <p>${literal('Send the invite code to one pilot. Paste the reply they send back.')}</p>
        ${codes}
        </details>`}
    </section>`;
}

function botControls(model, showFill) {
    const { players } = model.state;
    if (!model.host || players.length >= pilotLimit(model.state.settings)) return '';
    // Show one available callsign per flying style, even with seven bot seats.
    const available = new Map();
    for (const [id, seat] of Object.entries(BOT_SEATS)) {
        if (players.some(p => p.id === 'bot:' + id) || available.has(seat.characterId)) continue;
        available.set(seat.characterId, { id, ...seat });
    }
    const free = isFreeForAll(model.state.settings.mode);
    const fill = showFill || free ? button('fill-bots', t(free ? 'Fill with bots' : 'Fill teams with bots'), { disabled: model.busy }) : '';
    const add = [...available.values()].map(({ id, name, characterId }) => {
        const profile = BOT_CHARACTERS[characterId];
        const shipId = isQuickMode(model.state.settings.mode) ? MATCH_ROLES[defaultRole(characterId)].shipId : profile.starterShipId;
        return `<button type="button" data-match-action="add-bot" data-match-id="${id}"
            aria-label="${literal('Add bot')} · ${html(name)} · ${literal(profile.style)}"${unavailable(model.busy)}>
            ${hullArt(shipId)}<span>+ ${html(name)}<small>${literal(profile.style)}</small></span></button>`;
    }).join('');
    return `<section class="match-bots" aria-label="${literal('Add bot')}">${add}${fill}</section>`;
}

function readyMeter(pilots, key) {
    const count = pilots.filter(p => p[key]).length;
    const lights = pilots.map(p => `<i class="${p[key] ? 'lit' : ''}"></i>`).join('');
    return `<span class="match-meter${count === pilots.length ? ' is-ready' : ''}"><span aria-hidden="true">${lights}</span>${html(t('{count}/{total} ready', { count, total: pilots.length }))}</span>`;
}

function lobby(model) {
    const ready = model.state.canStart || model.soloReady;
    const { players, hostId, hasEnoughPilots } = model.state;
    const pending = players.filter(p => !p.starterReady);
    const teamMode = !isFreeForAll(model.state.settings.mode);
    const quick = isQuickMode(model.state.settings.mode);
    const loadout = quick ? '' : button('open-loadout', t(model.pilot.starterReady ? 'Review loadout' : 'Choose loadout'), { primary: !ready && !model.pilot.starterReady });
    const start = quick && teamMode && players.length < pilotLimit(model.state.settings)
        ? button('fill-bots', t('Fill teams with bots'), { primary: model.pilot.starterReady, disabled: model.busy })
        : button('start', t('Start round'), { primary: ready, disabled: !ready || model.busy });
    return {
        title: t(model.localOnly ? 'Play vs bots' : 'Multiplayer lobby'),
        meter: readyMeter(players, 'starterReady'),
        body: `${model.native ? invitation(model) : roomCode(model)}
            ${formats(model)}${quick ? roleCards(model) : ''}
            <div class="battle-board">${settings(model)}<div class="match-roster">${roster(model)}${botControls(model, teamMode && !quick)}</div></div>
            ${model.native ? '' : invitation(model)}`,
        footer: `${back(t('Leave room'))}${loadout}${model.host ? start : ''}`,
        hint: quick && !model.pilot.starterReady ? t('Pick a Tier II role to ready up.')
            : ready && quick && model.host ? t('{points} points per kill · Same ship back in {seconds} s', { points: QUICK_KILL_POINTS, seconds: QUICK_RESPAWN_SECONDS })
            : ready ? (model.host ? '' : t('Waiting for {name} to launch.', { name: players.find(p => p.id === hostId)?.name }))
            : !hasEnoughPilots && teamMode ? t('Each team needs {count} pilots.', {count: model.state.settings.teamSize})
            : !hasEnoughPilots ? t('Add a bot or invite a pilot to start.')
            : !model.pilot.starterReady ? t('Ready up with your current ship or change your loadout.')
            : t('Waiting for {names}', { names: pending.map(p => p.name).join(', ') }),
    };
}

function startingLoadout(model) {
    const { starterShipId: shipId, starterGear, pointsPerKill } = model.pilot;
    const formatter = new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: 1 });
    const num = value => formatter.format(value);
    const score = `<span class="match-loadout-score">${html(SHIPS[shipId].name)} <b>${html(pointsPerKill)} ${literal('pts / kill')}</b></span>`;
    if (model.loadoutStage !== 'equipment') {
        const cards = MULTIPLAYER_STARTER_IDS.map(id => {
            const active = shipId === id;
            const points = multiplayerKillPoints(id, starterMultiplayerFit(id, starterGear));
            return `<button type="button" class="run-offer run-hull-card${active ? ' is-selected' : ''}" data-match-action="starter" data-match-id="${html(id)}" aria-pressed="${active}">
                ${renderHullCard(id, { num, maxima: starterMaxima, showMounts: false, portraitArt: paintedPortrait(id, model.pilot.paint), caption: `${num(points)} ${t('pts / kill')}` })}
            </button>`;
        }).join('');
        return {
            title: t('Choose a starting hull'),
            body: `<div class="run-offers match-hulls">${cards}</div>`,
            footer: `${score}${back(t('Back to lobby'))}${button('loadout-equipment', t('Fit equipment'), { primary: true })}`,
        };
    }

    const outfit = starterMultiplayerFit(shipId, starterGear);
    const fit = outfit.loadouts[shipId];
    const stock = starterMultiplayerFit(shipId).loadouts[shipId];
    const picker = (slot, title) => {
        const items = [stock[slot][0], ...STARTER_GEAR[slot].filter(id => id !== stock[slot][0])];
        return `<section class="match-gear-group" aria-label="${literal(title)}"><h3>${literal(title)}</h3>${items.map((id, index) => {
            const item = OUTFIT_ITEMS[id];
            const active = fit[slot][0] === id;
            const name = id ? t(item.name) : t('No module');
            const note = index === 0 ? t('Stock fit') : t(gearNote[id]);
            const image = item ? hardware(item, 'match-gear-image') : '<span class="match-gear-empty" aria-hidden="true">—</span>';
            return `<button type="button" class="match-gear-option" aria-pressed="${active}" data-match-action="starter-gear" data-match-slot="${slot}" data-match-id="${index ? html(id) : ''}">
                <span class="match-gear-icon" aria-hidden="true">${image}</span><span><b>${html(name)}</b><small>${html(note)}</small></span>
            </button>`;
        }).join('')}</section>`;
    };
    const stats = runShipTotals({ shipId, outfitting: outfit });
    const readout = [['Sustained fire', `${num(stats.sustained)}/s`], ['Energy capacity', num(stats.energy)],
        ['Shield recharge', `${num(stats.recharge)}/s`], ['Turning', `${num(stats.turn * 180 / Math.PI)}°/s²`]];
    const totals = `<dl class="match-fit-readout">${readout.map(([label, value]) => `<div><dt>${literal(label)}</dt><dd>${html(value)}</dd></div>`).join('')}</dl>`;
    return {
        title: t('Fit your starting equipment'),
        body: `<div class="match-gear-pickers"><div>${picker('guns', 'First gun mount')}${totals}</div>${picker('utility', 'Utility mount')}</div>`,
        footer: `${score}${button('loadout-hull', t('Back to hulls'))}${button('confirm-loadout', t(model.launchAfterLoadout && model.soloReady ? 'Launch round' : 'Confirm loadout'), { primary: true })}`,
    };
}

function joining(model) {
    if (model.waiting) return {
        title:t('Join multiplayer'),
        body:`<div class="match-welcome match-join"><div class="sortie-scene" aria-hidden="true">${hullArt('lancer')}</div>
            <div><h2>${html(model.nearbyName || model.joinCode || t('Room link'))}</h2><p>${html(model.name)}</p></div></div>`,
        footer:back(t('Cancel request')),
    };
    if (model.guestReply) return {
        title: t('Join multiplayer'),
        body: `<p>${literal('Send the reply code to the host to finish joining.')}</p>
            <div class="match-code-row">${output('reply', 'Reply code', model.guestReply)}</div>`,
        footer: back(t('Back')),
    };
    return {
        title: t('Join multiplayer'),
        body: `<div class="match-welcome match-join"><div class="sortie-scene" aria-hidden="true">${hullArt('lancer')}</div><div><label class="match-field">${literal('Pilot name')}<input data-match-field="name" maxlength="24" autocomplete="nickname" value="${html(model.name)}"></label>
        ${model.roomToken ? `<p>${literal(model.onlineRooms ? 'Connect uses Google STUN and shares your network address with the host.' : 'Open this room while connected to the host’s Wi-Fi.')}</p>`
        : model.prefilledInvite ? `<p class="internet-note">${literal('Connect uses Google STUN and shares your network address with the host.')}</p>`
        : `<label class="match-field">${literal('Room code or invite code')}<input data-match-field="invite" enterkeyhint="go" class="match-code-input" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="0000 / VR1.…" value="${html(model.joinCode)}"></label>
        <p class="internet-note" ${internetOffer(model.joinCode)||model.onlineRooms && (roomCodeFrom(model.joinCode)||roomTokenFromUrl(model.joinCode))?'':'hidden'}>${literal('Connect uses Google STUN and shares your network address with the host.')}</p>
        <p class="room-note">${literal('Enter four digits or paste a room link or invite code.')}</p>`}</div></div>`,
        footer: `${back(t('Back'))}${button('join-code', t(model.roomToken ? 'Join room' : 'Connect'), { primary: true, disabled: model.busy })}`,
    };
}

export function lossCause(loss){
    const weapon=LAUNCHERS[loss?.weaponId]??WEAPONS[loss?.weaponId];
    return [loss?.friendly && t('Friendly fire'), loss?.killer,
        weapon ? t(weapon.nameKey??weapon.id) : t('Collision')].filter(Boolean).join(' · ');
}

function quickRefit(pilot,shop,impact){
    const loss=pilot.loss;
    const missile=LAUNCHERS[loss?.weaponId];
    const weapon=missile??WEAPONS[loss?.weaponId];
    const cause=lossCause(loss);
    const order=missile?['countermeasures','thrusters-mk2','recovery-shield']:!weapon?
        ['armor-mk2','thrusters-mk2','shield-mk2']:weapon.kind==='beam'?
        ['recovery-shield','shield-mk2','ripper']:['shield-mk2','armor-mk2','beam-emitter'];
    const offers=shop?.equipment??[],cards=[];
    for(const id of new Set([...order,...offers.map(item=>item.baseId)])){
        const item=offers.find(i=>i.baseId===id && i.affordable);
        if(!item)continue;
        const slot=item.slots.find(s=>!s.itemId) ?? item.slots.find(s=>s.itemId!==item.id);
        if(!slot || (slot.itemId && item.category==='utility'))continue;
        const replacing=OUTFIT_ITEMS[slot.itemId];
        cards.push(`<button class="quick-fit" data-match-action="buy-equipment" data-match-id="${html(item.id)}" data-match-slot="${html(slot.slot)}" data-match-index="${slot.index}">
            ${hardware(OUTFIT_ITEMS[item.id],'match-gear-image')}
            <span><b>${literal(item.name)}</b><small>${replacing?'↔ '+literal(replacing.name):literal('Slot')+' '+(slot.index+1)} · ${slot.pointsPerKill} ${literal('pts / kill')}</small>
            <strong>${item.price?html(formatCredits(item.price)):literal('Owned spare')}</strong></span></button>`);
        if(cards.length===3)break;
    }
    return `<div class="loss-report">${hullArt(pilot.shipId, pilot.paint)}<span><small>${literal('Ship lost')}</small><b>${html(cause)}</b></span><strong>+${html(formatCredits(loss?.payout??0))}</strong></div>
        ${lossReport(impact,html,false)}${cards.length?`<h3 class="fit-heading">${literal('Quick refit')}</h3><div class="quick-fits">${cards.join('')}</div>`:''}
        <h3 class="fit-heading">${literal('Workshop')}</h3>`;
}

function shop(model) {
    const { pilot, shop } = model;
    const hulls = (shop?.hulls ?? []).map(hull => `<li class="match-shop-row">${hullArt(hull.id)}<span><b>${html(hull.name)}</b><small>${literal('Tier')} ${html(hull.tier)} · ${html(formatCredits(hull.price))}</small></span>
        <button type="button" class="match-button" data-match-action="buy-hull" data-match-id="${html(hull.id)}"${unavailable(!hull.affordable || hull.id === pilot.shipId)}>${hull.id === pilot.shipId ? literal('Current') : `+${html(hull.pointsPerKill)} ${literal('pts / kill')}`}</button></li>`).join('');
    const groups = new Map();
    for (const item of shop?.equipment ?? []) {
        const entries = groups.get(item.category) ?? [];
        entries.push(item);
        groups.set(item.category, entries);
    }
    const equipment = [...groups].map(([category, items]) => `<details data-match-details="gear-${html(category)}"><summary>${hardware(OUTFIT_ITEMS[items[0].id], 'match-gear-image')}${literal(category[0].toUpperCase() + category.slice(1))}</summary>
        <ul class="match-shop-list">${items.map(item => `<li class="match-shop-row">${hardware(OUTFIT_ITEMS[item.id], 'match-gear-image')}<span><b>${html(t(item.name))} ${['','I','II','III'][item.tier]}</b><small>${item.spares ? literal('Owned spare') : html(formatCredits(item.price))}</small></span>
        <div class="match-shop-slots">${item.slots.map(slot =>
            `<button type="button" class="match-button" data-match-action="buy-equipment" data-match-id="${html(item.id)}" data-match-slot="${html(slot.slot)}" data-match-index="${html(slot.index)}"${unavailable(!item.affordable || slot.itemId === item.id)}>${literal('Slot')} ${Number(slot.index) + 1} · +${html(slot.pointsPerKill)} ${literal('pts / kill')}</button>`).join('')}</div></li>`).join('')}</ul>
    </details>`).join('');
    return {
        title: t('Refit before relaunch'),
        body: `<div class="match-bank"><b>${html(formatCredits(pilot.credits))}</b><span>${html(SHIPS[pilot.shipId]?.name)} · ${literal('Tier')} ${html(SHIPS[pilot.shipId]?.tier)}</span><span>+${html(pilot.pointsPerKill)} ${literal('pts / kill')}</span></div>
        ${quickRefit(pilot,shop,model.loss)}<div class="match-refit"><details data-match-details="hulls"><summary>${hullArt(pilot.shipId, pilot.paint)}${literal('Ships')}</summary><ul class="match-shop-list">${hulls}</ul></details>
        ${equipment}</div>${roster(model, true)}`,
        footer: `${back(t('Leave room'))}${button('respawn', t('Relaunch'), { primary: true, disabled: model.busy })}`,
    };
}

function teamTotals(state) {
    return state.standings.teams.length ? `<div class="match-team-totals">${state.standings.teams.map(team =>
        `<span class="match-team ${html(team.id)}">${html(teamLabel(team.id))} <b>${html(team.score)}</b></span>`).join('')}</div>` : '';
}

function scoreBanner(state,title,ended) {
    const site=state.settings.siteId, result=state.result;
    const winners=ended?state.players.filter(p=>result?.winnerTeams?.length
        ? result.winnerTeams.includes(p.team) : result?.winnerIds?.includes(p.id)):[];
    const art=ARENA_SITES[site]?`<img class="match-panorama" alt="" src="./art/dock/arenas/${html(site)}.webp">`:'';
    return `<div class="match-banner">${art}
        <div><small>${literal(ARENA_SITES[site]?.name??'')}</small><p class="match-result">${html(title)}</p></div>
        ${teamTotals(state)}
        ${winners.map(p=>`<figure>${hullArt(p.shipId, p.paint)}<figcaption>${html(p.name)}</figcaption></figure>`).join('')}
    </div>`;
}

function scores(model, ended) {
    const { state } = model;
    const result = state.result;
    const winners = result?.winnerTeams?.length ? result.winnerTeams.map(teamLabel)
        : (result?.winnerIds ?? []).map(id => state.players.find(pilot => pilot.id === id)?.name).filter(Boolean);
    const title = ended ? t('Round complete') : t('Scoreboard');
    const humans = state.players.filter(p => p.connected && !p.bot);
    const voting = ended && state.hasEnoughPilots && humans.length > 1;
    const pending = humans.filter(p => !p.again);
    const winner = winners.length > 1 ? t('Draw') : t('Winner · {name}', { name: winners[0] ?? '—' });
    return {
        title,
        meter: voting ? readyMeter(humans, 'again') : '',
        body: `${scoreBanner(state,ended?winner:state.settings.mode==='blackbox'?t('First to 3'):t('{time} remaining',{time:matchClock(model.remainingSeconds)}),ended)}${roster(model,true)}${!ended && model.host && state.players.some(p=>p.away)?invitation(model):''}`,
        footer: `${ended ? back(t('Leave room')) : button('leave', t('Leave room'))}${ended ? model.host ? button('rematch', t('Return to lobby')) : '' : back(t('Resume flight'))}${ended&&state.hasEnoughPilots?button('again',t(model.pilot.again?'Ready':'Rematch'),{primary:true,disabled:model.pilot.again}):''}`,
        hint: voting && pending.length < humans.length ? t('Waiting for {names}', { names: pending.map(p => p.name).join(', ') })
            : ended && state.hasEnoughPilots ? t('Rematch with your starting loadout.')
            : ended && !model.host ? t('Waiting for the host to return to the lobby.') : '',
    };
}

function browserRooms(model) {
    const rooms=model.rooms;
    const hint = rooms===undefined ? 'Looking for rooms…' : rooms===null ? 'Directory offline. Use a private invite.'
        : 'No rooms nearby. Have a code? Choose Join.';
    return `<strong>${literal('Nearby rooms')}</strong>${rooms?.length ? rooms.map(room =>
        `<button data-match-action="join-nearby" data-match-id="${html(room.id)}"><bdi>${html(room.name)}</bdi>
            <span>${html(t('{count} open', {count:room.seats}))}</span><b>${literal('Join')} ›</b></button>`).join('') : `<span>${literal(hint)}</span>`}`;
}

function admissions(model) {
    return model.requests.map(({id,name})=>`<div class="match-admit">
        <span>${literal('Join request')} · <bdi>${html(name)}</bdi></span>
        <button class="match-button" data-match-action="decline" data-match-id="${html(id)}">${literal('Decline')}</button>
        <button class="match-button match-primary" data-match-action="approve" data-match-id="${html(id)}">${literal('Approve')}</button>
    </div>`).join('');
}

function nearbyRooms(model) {
    const rooms = model.nativeRooms;
    const entries = rooms.map(room => `<li class="match-shop-row"><b>${html(room.name)}</b>
        <button type="button" class="match-button match-primary" data-match-action="join-nearby" data-match-id="${html(room.id)}"${unavailable(Boolean(model.joiningNearby))}>${literal('Join')}</button></li>`).join('');
    return `<section class="match-invite" aria-label="${literal('Nearby rooms')}">
        <div class="match-nearby-heading"><h3>${literal('Nearby rooms')}</h3>${button('refresh-nearby', t(model.link ? 'Refresh' : 'Find rooms'), { disabled: Boolean(model.joiningNearby) })}</div>
        ${rooms.length ? `<ul class="match-shop-list">${entries}</ul>` : model.link ? `<p>${literal('No open rooms found on this Wi-Fi.')}</p>` : ''}
    </section>`;
}

function driftView(model) {
    const {state,pilot,hangar:h,host,screen} = model;
    if (model.confirmLeave) {
        const closing = host && !model.localOnly;
        return {title:t(closing?'Close raid':'Leave'),
            body:`<p>${literal(state?.settings.driftPractice?'End this practice flight? Your hangar will stay as it was.':closing?'Close the raid? Pilots still flying will lose their ships and cargo.':'Abandon this raid? You will lose your cargo and uninsured gear.')}</p>`,
            footer:button('drift-forfeit',t(closing?'Close raid':'Leave'))+button('drift-stay',t('Stay'),{primary:true})};
    }
    if(screen==='score' && model.flight?.signals?.drift?.chart)
        return driftChartView(model,{html,literal,button,back,matchClock,hullArt});
    const sortie = pilot?.sortie;
    const practice=!!state?.settings.driftPractice;
    const report = Boolean(sortie?.outcome);
    const lobby = screen==='lobby';
    const ready = lobby && pilot.starterReady;
    const playing = state?.phase==='playing';
    const labels = {extracted:'Extracted',destroyed:'Ship destroyed',stranded:'Stranded',lost:'Lost contact'};
    const craft = sortie ? pilot.shipId : h.shipId;
    const earned = sortie?.outcome==='extracted';
    const recorder=model.flight?.signals?.drift;
    const event=report && dispatch(recorder?.sector?.opening?.id);
    const knowledge=sortie?.intel.filter(id=>DRIFT_INTEL[id]?.group==='file' && !recorder?.launchIntel?.has(id))??[];
    const locations=sortie?.intel.filter(id=>DRIFT_INTEL[id]?.group!=='file').length??0;
    const risk = [h.tool && t(DRIFT_TOOLS[h.tool].name),h.shipId!=='wayfarer' && SHIPS[h.shipId].name,...Object.values(h.gear).map(id=>id && t(OUTFIT_ITEMS[id].name))].filter(Boolean);
    const pilots = state?.players.filter(p=>!p.bot) ?? [];
    const roster = pilots.length>1 || lobby && !model.localOnly ? `<div class="drift-roster">${pilots.map(p=>
        `<div>${hullArt(p.shipId, p.paint)}<span>${html(p.name)}</span><b>${literal(p.sortie?labels[p.sortie.outcome]??'In flight':p.starterReady?'Ready':'Fitting')}</b></div>`).join('')}</div>` : '';
    const touch=globalThis.matchMedia?.('(pointer:coarse)').matches;
    const guide = `<div class="drift-guide">
        <p><b>01</b>${literal(touch?'Your transponder is off. Follow the blue marker to the wreck. Tap the radar to plot a new course.':'Your transponder is off. Follow the blue marker to the wreck. Press K to plot a new course.')}</p>
        <p><b>02</b>${literal(touch?'Fly within 50 km to collect cargo. Shoot the clamps or tap Power up beside a relay.':'Fly within 50 km to collect cargo. Shoot the clamps or press J beside a relay to power it.')}</p>
        <p><b>03</b>${literal(touch?'Tap Call within 260 km of a gate. Nearby pilots can hear you. After 30 seconds, fly through on green.':'Press J within 260 km of a gate. Nearby pilots can hear you. After 30 seconds, fly through on green.')}</p></div>`;
    const lost = report && !earned;
    const equipment = Object.values(pilot?.starterGear ?? {}).filter(id=>id && OUTFIT_ITEMS[id]).map(id=>t(OUTFIT_ITEMS[id].name));
    const fate = practice ? t('Practice ended · Your hangar is unchanged.') : lost && craft !== 'wayfarer' ? t('Hull lost · Hestia insured') : lost ? t('Insured hull returned') : t('Hull returned');
    const manifest = sortie ? `<div class="drift-manifest">
        ${event?`<small class="drift-opener">${html(event.title)}</small>`:''}
        <strong class="${lost?'is-lost':''}">${literal(earned?'Salvage value':report?'Lost cargo':'In the hold')} · ${html(formatCredits(cargoValue(sortie.cargo)))}</strong>
        ${sortie.cargo.map(id=>`<div><span>${literal(DRIFT_CARGO[id].name)}${earned&&id.includes(':')?' · '+literal('Equipment'):''}</span><b>${html(formatCredits(DRIFT_CARGO[id].price))}</b></div>`).join('') || `<p>${literal('Empty hold')}</p>`}
        ${report ? `<p class="drift-fate" data-lost="${lost}">${html(fate)}</p>
           ${!practice && sortie.tool?`<p>${literal(DRIFT_TOOLS[sortie.tool].name)} · ${literal(sortie.toolUsed?'Used':lost?'Lost':'Returned')}</p>`:''}
           ${!practice && knowledge.length?`<p class="drift-note">${literal('New field notes')} · ${html(knowledge.map(id=>t(DRIFT_INTEL[id].name)).join(' · '))}</p>`:''}
           ${!practice && locations?`<p>${html(t('{count} locations on file',{count:locations}))}</p>`:''}
           ${!practice && equipment.length?`<p>${literal(lost?'Gear lost':'Gear returned')} · ${html(equipment.join(' · '))}</p>`:''}
           ${!practice && earned && sortie.cargo.length?`<p>${literal('Sell cargo in the hangar for credits. Recovered gear is ready to fit.')}</p>`:''}
           ${lost?lossReport(model.loss,html):''}` : ''}
        </div>` : '';
    const title = (practice ? t('Practice')+' · ' : '') + (report ? t(labels[sortie.outcome]) : t('The Drift'));
    const mode = state?.settings.friendlyFire?'Rivals':'Crew';
    const record = report && driftDebrief(model.flight,sortie,{html,matchClock});
    const banner = `<section class="drift-brief">
        ${record||`<div class="drift-scene">${hullArt(craft, h.paint && !report ? DRIFT_FINISH : pilot?.paint ?? model.paint)}
        <div><small>${literal('Mourning Line')} · ${playing?`<span class="match-result">${html(matchClock(model.remainingSeconds))}</span>`:report?html(matchClock(state.remainingSeconds)):matchClock(RAID_MINUTES*60)}</small>
        <strong>${literal(practice?'Dead Watch':'Uncharted wrecks')}</strong></div>
        ${screen==='drift'?button('drift-practice',t('Practice · No stakes')):''}</div>`}
        <div class="drift-copy"><div class="drift-ledger"><b>${html(SHIPS[craft].name)}</b><strong>${html(formatCredits(h.credits))}</strong></div>
        ${manifest || guide}
        ${!sortie?`<aside>${practice?literal('Practice · No stakes'):risk.length?literal('At risk')+' · '+html(risk.join(' · ')):literal('Insured hull · No upgrades at risk')}</aside>`:''}</div></section>`;
    const shop = button('drift-shop',t('Hangar'));
    let footer;
    if (screen==='drift') footer=back(t('Back'))+shop+button('drift-host',t('Host raid'))+button('drift-solo',t('Fly solo'),{primary:true});
    else if (lobby) footer=back(t('Leave'))+(ready?'':shop)+button('drift-ready',t(ready?'Change fit':'Ready'),{primary:!ready})
        +(host?button('start',t('Launch'),{primary:true,disabled:!state.canStart}):'');
    else if (screen==='score') footer=button('leave',t('Leave'))+back(t('Resume'));
    else if (playing) footer=button('leave',t(host?'Close raid':'Leave'));
    else footer=back(t('Leave'))+shop+(host?button('rematch',t(practice?'Practice again':'Next raid'),{primary:true}):'');
    const setup = lobby && !model.localOnly ? `<div class="drift-mode">${host?button('drift-mode',t(mode)+' ↔'):`<b>${literal(mode)}</b>`}
        <span>${literal(mode==='Crew'?'Fly together. Friendly fire is off.':'Other pilots can shoot you and take your haul.')}</span></div>` : '';
    const hint = playing && report ? t('Pilots are still flying. Keep the room open until they get out.')
        : screen==='drift'?t('Each raid has a new layout. Practice uses a fixed chart and leaves your hangar untouched.')
        : screen==='score'?t('The raid continues while this screen is open.'):'';
    return {title,body:(lobby?roomCode(model):'')+banner+setup+roster+(lobby || playing && pilots.some(p=>p.away)?invitation(model):'')
        +(screen==='score'?guide:''),footer,hint};
}


export class MultiplayerView {
    constructor(ui, action) {
        this.ui = ui;
        this.panel = ui.root.querySelector('#multiplayer-panel');
        this.panel.addEventListener('click', event => {
            if (event.target.closest('[data-squad-close]')) return void this.closeSheet();
            const setting = event.target.closest('[data-match-setting], [data-setting-value]');
            if (setting && !setting.disabled) {
                if (setting.dataset.matchSetting === 'siteId') return action('open-sites');
                return action('setting', { key: setting.dataset.matchSetting ?? 'siteId',
                    value: setting.dataset.settingValue ?? setting.dataset.settingNext, id: setting.dataset.matchId });
            }
            const control = event.target.closest('[data-match-action]');
            if (control && !control.disabled) action(control.dataset.matchAction, control.dataset);
        });
        this.panel.addEventListener('keydown', event => {
            if (event.key !== 'Enter' || event.isComposing || !event.target.matches('input[data-match-field]')) return;
            const join = this.panel.querySelector('[data-match-action="join-code"]');
            if (!join) return;
            event.preventDefault();
            event.stopPropagation();
            const invite = this.panel.querySelector('[data-match-field="invite"]');
            if (invite && !invite.value.trim() && event.target !== invite) invite.focus();
            else if (!event.repeat) join.click();
        });
        this.panel.addEventListener('input', event => {
            const field = event.target;
            if (field.dataset.matchField) action('field', { key: field.dataset.matchField, value: field.value });
        });
    }

    updateRooms(model) {
        const panel=this.panel.querySelector('.match-directory');
        if (panel) panel.innerHTML=browserRooms(model);
    }

    render(model) {
        const { screen } = model;
        let view;
        if (model.paintBay) {
            view = paintView(model.paintBay, {button, back, html});
            // Never detach the live canvas when another pilot readies up or
            // the local pilot changes swatches during a drag.
            const controls = this.panel.querySelector('.match-paint-controls');
            if (controls && this.panel.dataset.paint === 'true') {
                const choice = document.activeElement?.dataset.choice;
                controls.innerHTML = view.controls;
                this.panel.querySelector('[data-choice="factory"]').setAttribute('aria-pressed', !model.paintBay.draft);
                if (choice) this.panel.querySelector(`[data-choice="${choice}"]`)?.focus({preventScroll:true});
                void syncPaintPreview(this, model.paintBay);
                return;
            }
        } else if (screen==='drift-shop') view=driftShopView(model,{html,literal,hardware,back});
        else if (screen==='drift' || model.state?.settings.mode==='drift' && ['lobby','drift-result','score','ended'].includes(screen)) view=driftView(model);
        else if (screen==='squad' || model.state?.settings.mode==='squad' && ['lobby','score','ended'].includes(screen))
            view=squadView(model,{html,literal,button,back,hullArt,invitation,readyMeter});
        else if (screen === 'welcome') {
            view = {
                title: t('Multiplayer'),
                body: `<div class="match-welcome"><div class="match-window"><div class="sortie-scene" aria-hidden="true">${hullArt('blade')}${hullArt('talon')}</div>
                    ${model.discovery ? `<section class="match-directory" aria-live="polite">${browserRooms(model)}</section>` : ''}</div><div><p>${literal(model.discovery ? model.onlineRooms ? 'Nearby rooms share a public network address. Joining uses Google STUN.' : 'Choose a nearby room or host a game for up to eight pilots.' : model.native?'Play against bots or with up to seven friends on the same Wi-Fi.':'Fly against bots or invite up to seven friends over Wi-Fi or the internet.')}</p>
                    <label class="match-field">${literal('Pilot name')}<input data-match-field="name" maxlength="24" autocomplete="nickname" value="${html(model.name)}"></label>
                    ${model.discovery ? `<button class="match-visibility" data-match-action="visibility" aria-pressed="${model.listed}">${literal('List my room nearby')}</button>` : ''}
                    <div class="match-ventures">${squadEntry({literal})}<button class="drift-entry" data-match-action="drift"><strong>${literal('The Drift')}</strong><span>${literal('Salvage raid · 1–4 pilots')} ›</span></button></div>
                    ${model.native ? nearbyRooms(model) : ''}</div></div>`,
                footer: `${back(t('Back'))}${model.native ? '' : button('show-join', t('Join'))}${button('host', t('Host room'))}${button('solo-bots', t('Play vs bots'), { primary: true })}`,
            };
        } else if (screen === 'join' || screen==='reconnect') view = screen==='reconnect' && model.native
            ? {title:t('Rejoin flight'),body:nearbyRooms(model),footer:back(t('Leave room'))}:joining(model);
        else if (screen === 'lobby') view = model.pickingSite ? siteChart(model) : lobby(model);
        else if (screen === 'loadout') view = startingLoadout(model);
        else if (screen === 'shop') view = shop(model);
        else if (screen === 'score' || screen === 'ended') view = scores(model, screen === 'ended');
        else if (screen === 'preparing') view = {
            title: t('Preparing arena'),
            body: `<p>${literal(model.soloReady ? 'Loading ships and the arena…' : 'Waiting for every pilot to load the arena.')}</p>`,
            footer: back(t('Leave room')),
        };
        else if (screen === 'disconnected') view = {
            title: t('Room disconnected'), body: '', footer: back(t('Back to title')),
        };
        else return this.hide();
        if (screen==='lobby' && model.requests?.length && !model.paintBay && !view.live)
            view.body=`<aside class="match-requests" aria-live="polite">${admissions(model)}</aside>`+view.body;
        if (screen==='reconnect') {
            view.title=t('Rejoin flight');
            view.body=`<aside class="match-rejoin"><b data-rejoin-clock></b> ${model.guestReply?'':literal(model.native?'Find your room on the same Wi-Fi.':model.rejoinRoom?'Reconnect here to keep your pilot.':'Paste a fresh invite here to keep your pilot.')}</aside>`+view.body;
        }
        const scroll = this.panel.querySelector('.match-scroll')?.scrollTop ?? 0;
        const openDetails = [...this.panel.querySelectorAll('details[open]')].map(item => item.dataset.matchDetails);
        const closeDetails = [...this.panel.querySelectorAll('details:not([open])')].map(item => item.dataset.matchDetails);
        const previous = this.panel.dataset.screen;
        const showPaint = !model.paintBay && !model.pickingSite && !view.paintClosed && (
            screen === 'loadout' || screen === 'lobby' || screen === 'drift'
            || (screen === 'drift-shop' && (!model.state || model.state.phase === 'lobby')));
        const changingPaint = (this.panel.dataset.paint === 'true') !== Boolean(model.paintBay);
        this.panel.dataset.paint = String(Boolean(model.paintBay));
        const chart = screen === 'lobby' && Boolean(model.pickingSite);
        const changingChart = (this.panel.dataset.chart === 'true') !== chart;
        this.panel.dataset.chart = String(chart);
        const previousStage = this.panel.dataset.loadoutStage;
        const focus = document.activeElement;
        const field = previous === screen && this.panel.contains(focus) && focus.dataset.matchField;
        const keepControl = this.panel.contains(focus) && (
            screen === 'drift-shop' && focus.matches('[data-match-action="drift-tab"], [data-match-action="drift-trade"]')
            || screen === 'loadout' && focus.matches('[data-match-action="starter"], [data-match-action="starter-gear"]')
            || screen === 'lobby' && focus.matches('[data-match-setting], [data-match-action=toggle-ready], [data-match-action=role]')) ? focus.dataset : undefined;
        const selection = field ? [focus.selectionStart, focus.selectionEnd, focus.selectionDirection] : undefined;
        this.panel.dataset.screen = screen;
        this.panel.dataset.loadoutStage = screen === 'loadout' ? model.loadoutStage : '';
        // A remote ready/roster update can arrive between pointerdown and
        // click. Keep unchanged footer controls attached through that update.
        if (!this.card || previous !== screen) {
            this.panel.innerHTML = `<article class="match-card">
                <header></header>
                <div class="match-scroll"></div>
                <p class="match-message" role="status"></p>
                <footer class="match-actions"></footer>
            </article>`;
            this.card = this.panel.firstElementChild;
            this.footer = undefined;
        }
        const [header, body, status, footer] = this.card.children;
        // The squad room updates in place: pilots ready up while others choose.
        const fill = view.live && this.live ? patch : (node, markup) => { node.innerHTML = markup; };
        const lostFocus = view.live && this.panel.contains(focus);
        this.live = Boolean(view.live);
        if (view.id) this.card.id = view.id;
        else this.card.removeAttribute('id');
        const paintShip = view.paintShip ? view.paintShip : screen === 'drift' || screen === 'drift-shop' || model.state?.settings.mode === 'drift'
            ? model.hangar?.shipId : model.pilot?.starterShipId;
        fill(header, `<h2 id="multiplayer-heading" tabindex="-1">${html(view.title)}</h2>${view.lead ?? ''}${showPaint ? paintEntry(model.pilot?.paint ?? model.paint,paintShip) : ''}${view.meter ?? ''}`);
        fill(body, view.body);
        status.textContent = model.status || (model.storageWarning && model.hangar && t('Hangar storage unavailable. Changes last only this session.')) || view.hint || '';
        if (this.footer !== view.footer) {
            fill(footer, view.footer);
            this.footer = view.footer;
        }
        this.setSquadClock(model.state?.seconds);
        clearInterval(this.rejoinTimer);
        const clock = this.panel.querySelector('[data-rejoin-clock]');
        if (clock) {
            const update=()=>{
                const seconds=Math.max(0,Math.ceil((model.rejoinUntil-Date.now())/1000));
                clock.textContent=seconds?t('Autopilot · {seconds} s',{seconds}):t('Seat may have expired.');
                if(!seconds || !clock.isConnected)clearInterval(this.rejoinTimer);
            };
            this.rejoinTimer=setInterval(update,1000);
            update();
        }
        const qr=this.panel.querySelector('.match-qr');
        if(qr && qr.dataset.room!==model.roomUrl)import('../../../vendor/qrcode.js').then(({default:encode})=>{
            if(!qr.isConnected)return;
            const symbol=encode(0,'M');
            symbol.addData(model.roomUrl);symbol.make();
            qr.innerHTML=symbol.createSvgTag(4,16);
            qr.dataset.room=model.roomUrl;
            qr.scrollIntoView({block:'nearest'});
        }).catch(()=>{qr.textContent=t('Select and copy the code.');});
        this.panel.classList.remove('is-hidden');
        this.ui.root.querySelector('#title-screen').inert = true;
        if (model.paintBay || this.paintPreview) void syncPaintPreview(this, model.paintBay);
        if (changingPaint && !model.paintBay && showPaint) {
            this.panel.querySelector('[data-match-action="paint-open"]').focus({ preventScroll:true });
        } else if (changingChart && screen === 'lobby') {
            const target = this.panel.querySelector(model.pickingSite ? '[data-setting-value][aria-pressed=true]' : '[data-match-setting=siteId]');
            target?.focus({preventScroll:true});
            target?.scrollIntoView({block:'nearest'});
        } else if (changingPaint || previous !== screen || previousStage !== this.panel.dataset.loadoutStage) this.panel.querySelector('h2').focus({ preventScroll: true });
        else {
            for (const details of this.panel.querySelectorAll('details')) {
                if (openDetails.includes(details.dataset.matchDetails)) details.open = true;
                else if (closeDetails.includes(details.dataset.matchDetails) && details.dataset.matchDetails !== 'manual') details.open = false;
            }
            // Expanded refit lists can be much taller than the category grid.
            this.panel.querySelector('.match-scroll').scrollTop = scroll;
            if (selection) {
                const input = [...this.panel.querySelectorAll('[data-match-field]')].find(el => el.dataset.matchField === field);
                input?.focus({ preventScroll: true });
                input?.setSelectionRange(...selection);
            }
            if (keepControl) {
                const replacement = [...this.panel.querySelectorAll('[data-match-action], [data-match-setting]')].find(({ dataset }) =>
                    dataset.matchAction === keepControl.matchAction && dataset.matchSetting === keepControl.matchSetting
                    && dataset.matchId === keepControl.matchId && dataset.matchSlot === keepControl.matchSlot && dataset.type === keepControl.type);
                replacement?.focus({ preventScroll: true });
            }
            // The chosen card is gone once a stage advances.
            if (lostFocus && !this.panel.contains(document.activeElement)) this.panel.querySelector('h2').focus({ preventScroll: true });
        }
    }

    hide() {
        clearInterval(this.rejoinTimer);
        if (this.paintPreview) void syncPaintPreview(this);
        this.panel.classList.add('is-hidden');
        this.panel.dataset.screen = '';
        this.panel.dataset.paint = 'false';
        this.ui.root.querySelector('#title-screen').inert = false;
    }

    // The squad's ready-up countdown. Without seconds the clock stays dark.
    setSquadClock(seconds) {
        const running = Number.isFinite(seconds);
        for (const clock of this.panel.querySelectorAll('[data-squad-clock]')) {
            clock.textContent = running ? matchClock(seconds) : '';
            clock.classList.toggle('is-urgent', running && seconds <= 10);
        }
    }

    // Back closes an open invitation before it leaves the room.
    closeSheet() {
        const sheet = this.panel.querySelector('.squad-invite[open]');
        if (!sheet) return false;
        sheet.open = false;
        sheet.querySelector('summary').focus({ preventScroll: true });
        return true;
    }

    setClock(time) {
        const clock = this.panel.querySelector('.match-result');
        if (clock) clock.textContent = t('{time} remaining', { time });
    }

    async copy(key) {
        const control = this.panel.querySelector(`[data-match-copy="${key}"]`);
        if (!control) return false;
        try {
            await navigator.clipboard.writeText(control.value);
            return true;
        } catch {
            control.focus();
            control.select();
            return document.execCommand?.('copy') ?? false;
        }
    }
}
