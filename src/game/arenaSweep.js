// Arena range control: hiding is allowed, camping is not.
//
// Opponents in the Arena see and lose the pilot under exactly the career's
// rules (occlusion, range, the last-known search). What the Arena adds is a
// referee. Once no opponent has had the pilot resolved for SWEEP_GRACE
// seconds, range control sweeps the field and hands every hunter the pilot's
// position at that moment, then repeats every SWEEP_INTERVAL seconds while the
// pilot stays hidden. The sweep is a snapshot, never a live track: breaking
// away after the ping still makes the hunters search. The pilot hears the
// countdown first, so a hide is a breather or an ambush, not a stalemate.
//
// Callouts: while one opponent sees the pilot, every opponent that does not
// re-anchors on that sighting (a snapshot each second) instead of sweeping a
// stale spot or loitering at its entry.
import {t} from './i18n.js';
import {radarOffline} from './locations/thunderheadWeather.js';
import {dockConceals} from './locations/drydockLayout.js';

export const SWEEP_GRACE = 8;
export const SWEEP_WARNING = 3;
export const SWEEP_INTERVAL = 6;
const CALLOUT_INTERVAL = 1;
const CALLOUT_MOVE = 80;

const hunter = (ship, id) => ship.hull > 0 && ship.hostile && ship.targetId === id && !ship.surrendered && !ship.captured && !ship.poweredDown;

export function tracksArenaGuest(session,ship,guest){
    if(session.activeInstanceId==='thunderhead-deck'&&radarOffline(session,ship))return false;
    if(dockConceals(session,guest.position,ship.position))return false;
    return session.canSee(ship.position,guest.position,guest.dark,undefined,undefined,guest,ship);
}
const tracks=(session,ship,guest)=>guest?tracksArenaGuest(session,ship,guest):session.shipTracksPlayer(ship);

// A position from range control or a teammate is fresh intel: the hunter may
// burn a long clear leg to it (the travel AI reads `search.urgent`).
const urgent = (session, ship, anchor) => {
    session.beginSearch(ship, anchor, 'hostile');
    ship.search.urgent = true;
    if(ship.targetId!=='player')ship.search.squadTargetId=ship.targetId;
};

export function updateArenaSweep(session, dt) {
    const arena = session.arena;
    if (!arena || arena.observer)
        return;
    if(session.squad){
        // A visible pilot must not reset a hidden wingmate's clock. Each
        // search belongs to the same contact as the warning that caused it.
        for(const seat of session.squad.seats){
            if(seat.ship.poweredDown||seat.ship.hull<=0){
                seat.sweep=undefined;
                continue;
            }
            sweepPilot(session,dt,seat);
        }
    }else sweepPilot(session,dt);
}

function sweepPilot(session,dt,seat){
    const guest=seat?.pilot?seat.ship:undefined;
    const player=guest??session.save.player;
    const id=guest?.id??'player';
    const owner=seat??session.arena;
    // Range control scans the fast-moving rain curtains more frequently.
    const storm = session.activeInstanceId === 'thunderhead-deck';
    const grace = storm ? 4 : SWEEP_GRACE;
    const state = owner.sweep ??= { hidden: 0, nextAt: grace, warned: false, calloutAt: 0 };
    let hunters = 0, spotter;
    for (const ship of session.ships) {
        if (storm && !spotter && ship.arenaRunEnemy && ship.hostile && ship.hull > 0 && tracks(session,ship,guest))
            spotter = ship;
        if (!hunter(ship,id))
            continue;
        hunters++;
        // An entering contact that loses the pilot inside its briefing
        // window searches the briefed position at full burn.
        if (ship.search && !ship.search.urgent && ship.search.startedAt <= (ship.arenaEntryIntelUntil ?? -Infinity))
            ship.search.urgent = true;
        if (!spotter && tracks(session,ship,guest))
            spotter = ship;
    }
    const now = session.save.world.time;
    if (player.hull <= 0 || player.dockedAt || !hunters || spotter) {
        state.hidden = 0;
        state.nextAt = grace;
        state.warned = false;
        if (spotter && now >= state.calloutAt) {
            state.calloutAt = now + CALLOUT_INTERVAL;
            const sighting = guest ? guest.position : spotter.lastResolvedPlayer ?? player.position;
            for (const ship of session.ships) {
                if (ship === spotter || !hunter(ship,id) || tracks(session,ship,guest))
                    continue;
                // Keep a search that already heads for this spot: re-anchoring
                // every second would reset its approach for nothing.
                const anchor = ship.search?.anchor;
                if (anchor && Math.hypot(anchor[0] - sighting[0], anchor[1] - sighting[1], anchor[2] - sighting[2]) < CALLOUT_MOVE)
                    continue;
                urgent(session, ship, sighting);
            }
        }
        return;
    }
    state.hidden += dt;
    if (!state.warned && state.hidden >= state.nextAt - SWEEP_WARNING) {
        state.warned = true;
        const text=session.squad?(key,params)=>({key,params}):t;
        session.runRadio(text('Range control sweep in {seconds} seconds.', { seconds: SWEEP_WARNING }), text('SWEEP {seconds} S', { seconds: SWEEP_WARNING }),undefined,seat?.id);
    }
    if (state.hidden < state.nextAt)
        return;
    state.nextAt += storm ? 4 : SWEEP_INTERVAL;
    state.warned = false;
    for (const ship of session.ships) {
        if (!hunter(ship,id))
            continue;
        if(!guest)ship.lastResolvedPlayer = [...player.position];
        urgent(session, ship, guest?guest.position:ship.lastResolvedPlayer);
    }
    if(seat){
        session.pilotNotice({key:'Range sweep: your position is out.'},'danger',3200,'POSITION EXPOSED',seat.id,'scan');
        return;
    }
    session.ui.pushEvent(t('Range sweep: your position is out.'), 'danger', 3200, t('POSITION EXPOSED'));
    session.audio?.play?.('scan');
}
