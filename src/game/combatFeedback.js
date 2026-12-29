import {getLanguage, t} from './i18n.js';

// These two weapons have an actual time to discharge. Cruiser batteries
// charge independently, so a single countdown there would be misleading.
export function capitalWarning(target) {
    if (target.capitalTorpedoWarning) return t('TORPEDO');
    if (target.capitalDisarmed) return t('DISARMED');
    if (target.capitalAttack === 'CHARGING') {
        const name = target.variant === 'siege' ? t('LANCE') : target.variant === 'barge' ? t('FLAK') : '';
        if (!name || !Number.isFinite(target.capitalAttackRemaining)) return t('CHARGING');
        const seconds = (Math.ceil(target.capitalAttackRemaining * 10) / 10).toFixed(1);
        return name + ' ' + (getLanguage() === 'de' ? seconds.replace('.', ',') : seconds) + ' s';
    }
    return target.capitalAttack === 'SALVO' ? t('SALVO') : target.squadOrder ?? (target.trafficCapital ? target.readout : '');
}

// Eight one-second buckets per local life. Even a continuous beam needs no
// per-hit log, and only the final report ever enters an Arena checkpoint.
export function recordImpact(session, shield, hull, source, weapon, attackerId, lethal) {
    const now = Math.floor(session.save.world.time);
    const log = session.impactLog ??= Array.from({length:8}, () => ({time:-Infinity}));
    const bin = log[now & 7];
    if (bin.time !== now) Object.assign(bin, {time:now, shield:0, hull:0});
    bin.shield += shield;
    bin.hull += hull;
    if (!lethal) return;
    const attacker = attackerId && session.ships.find(s => s.id === attackerId);
    const kind = source === 'collision' ? 'collision' : weapon?.id === 'lance' ? 'lance'
        : weapon?.id === 'flak' ? 'flak' : weapon?.kind === 'mortar' ? 'guns'
        : source === 'missile strike' || source === 'blast damage' ? 'missile'
        : source === 'beam fire' || weapon?.kind === 'beam' ? 'beam' : source === 'weapons fire' ? 'guns' : 'collision';
    const report = {kind, attacker:attacker?.name, weapon:weapon?.hudNameKey ?? weapon?.nameKey, shield:0, hull:0};
    for (const bucket of log) if (bucket.time <= now && now-bucket.time < 8) {
        report.shield += bucket.shield;
        report.hull += bucket.hull;
    }
    session.impactLog = undefined;
    return report;
}

export function lossReport(report, escape, showCause = true) {
    if (!report) return '';
    const kind = report.kind;
    const weapon = kind === 'sentry' ? t('Sentry gun') : kind === 'radiation' ? t('Radiation leak')
        : kind === 'collision' ? t('Collision') : kind === 'flak' ? t('Flak burst')
        : kind === 'lance' ? t('Bow lance') : report.weapon ? t(report.weapon)
        : kind === 'missile' ? t('Missile') : kind === 'beam' ? t('Beam fire') : t('Gunfire');
    const hint = kind === 'sentry' ? t('Coast with your transponder off. Get behind a wreck or shoot the sentry.')
        : kind === 'radiation' ? t('Get 900 km from the marked source or shelter behind a wreck.')
        : kind === 'collision' ? t('Brake before turning. Your ship keeps drifting sideways.')
        : kind === 'flak' ? t('Turn hard at BREAK. Destroy the dish to weaken the next salvo.')
        : kind === 'lance' ? t('At BREAK the lance stops tracking. Boost across its path.')
        : kind === 'missile' ? t('At BREAK, turn hard and hold the turn. Boost if the missile is close.')
        : kind === 'beam' ? t('Break line of sight to cut off the beam.')
        : t('Change direction between bursts. Use cover to let your shields recharge.');
    return `<section class="impact-report">${showCause?`<strong>${escape([report.attacker,weapon].filter(Boolean).join(' · '))}</strong>`:''}
        <span>${escape(t('Last 8 s'))} · ${escape(t('Shields'))} −${Math.round(report.shield)} · ${escape(t('Hull'))} −${Math.round(report.hull)}</span>
        <p>${escape(hint)}</p></section>`;
}

export function shieldCollapse(session, own) {
    const time = session.save.world.time;
    const clock = own ? 'shieldBreakFeedbackAt' : 'targetShieldFeedbackAt';
    if (time < (session[clock] ?? -Infinity) + (own ? 2 : 1.5)) return false;
    session[clock] = time;
    if (own) session.setOwnMonitorStatus(t('SHIELDS DOWN'), 2000);
    else {
        session.setMonitorStatus(t('TARGET SHIELDS DOWN'), 1800);
        (session.audio?.playCockpit ?? session.audio?.play)?.call(session.audio,'targetShieldBreak',.7);
    }
    return true;
}

export function confirmImpact(session, hull, weapon) {
    const time = session.save.world.time;
    if (time < (session.nextHitTick ?? -Infinity)) return;
    session.hitTick = hull ? 'hull' : 'shield';
    session.hitStyle = weapon?.kind === 'ripper' ? 'scatter' : weapon?.kind === 'beam' ? 'beam'
        : weapon?.kind === 'gauss' || weapon?.kind === 'mortar' || weapon?.category === 'launcher' ? 'heavy' : 'pulse';
    session.hitTickUntil = time + (session.hitStyle === 'heavy' ? .19 : .12);
    session.nextHitTick = time + .24;
    session.audio?.playCockpit?.(hull ? 'confirmHull' : 'confirmShield');
}
