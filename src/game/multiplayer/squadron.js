import { Quaternion, Vector3 } from '../../../vendor/three.module.min.js';
import { MATCH_STEP } from './matchTiming.js';

const from = new Vector3(), to = new Vector3(), nose = new Vector3(), rotation = new Quaternion();
const OFFER = 150, ANSWER = 39, WAIT = 360, ASSIST = 480; // 60 Hz
const ready = (pilot, tick) => pilot?.connected && !pilot.away && pilot.alive &&
    pilot.actor?.hull > 0 && pilot.actor.deployUntilTick <= tick;

// A call belongs to one life. Reserve the responder while the offer is open,
// so two pilots can independently ask for help on the same simulation tick.
export class Squadron {
    constructor(world) {
        this.world = world;
        this.calls = new Map();
    }

    send(id, reply) {
        const {match, tick, events} = this.world;
        const pilot = match.players.get(id);
        if (!ready(pilot, tick) || !pilot.team || pilot.bot || match.drift) return;
        const actor = pilot.actor;
        if (reply != null) {
            const call = this.calls.get(reply.from);
            if (!call || call.at !== reply.at || !this.valid(call)) return;
            if (reply.cancel) {
                if (call.caller === actor) {
                    this.release(call);
                    this.calls.delete(id);
                } else if (call.helper === actor) this.release(call);
            } else if (call.helper === actor && !call.accepted && tick < call.deadline) this.accept(call);
            return; // A delayed answer must never turn into a new request.
        }
        if (tick < pilot.radioAt || this.calls.has(id)) return;
        for (const call of this.calls.values()) {
            if (call.helper !== actor) continue;
            if (call.accepted) return;
            // We also called before the other pilot's offer reached us.
            this.release(call);
        }
        const target = match.players.get(actor.targetId)?.actor;
        const mark = target?.team && target.team !== actor.team && actor.receiver.tracks.has(target.id) ? target : null;
        const call = {caller:actor, mark, at:tick, tried:new Set(), expires:tick + WAIT};
        this.calls.set(id, call);
        pilot.radioAt = tick + 180;
        this.assign(call);
        events.push({type:'radio', call:mark ? 'mark' : 'help', team:actor.team, ownerId:id,
            targetId:mark?.id ?? id, helperId:call.helper?.id});
    }

    valid({caller, mark, expires}) {
        const {tick, match} = this.world;
        const pilot = match.players.get(caller.id);
        return tick < expires && ready(pilot, tick) && pilot.actor === caller &&
            (!mark || match.players.get(mark.id)?.actor === mark && mark.hull > 0 && caller.receiver.tracks.has(mark.id));
    }

    assign(call) {
        const {match, bots, tick, site, session, box} = this.world;
        const {caller, mark} = call;
        let best = Infinity;
        for (const pilot of match.players.values()) {
            if (pilot.team !== caller.team || !ready(pilot, tick) || this.calls.has(pilot.id) ||
                call.tried.has(pilot.id) || box?.state.carrier === pilot.id) continue;
            const candidate = pilot.actor;
            if (mark && !candidate.receiver.tracks.has(mark.id)) continue;
            let reserved = false;
            for (const other of this.calls.values()) if (other !== call && other.helper === candidate) reserved = true;
            if (reserved) continue;
            from.fromArray(candidate.position);
            to.fromArray((mark ?? caller).position);
            const blocked = site.instanceId && session.lineBlocked(from, to, candidate.id);
            const distance = from.distanceTo(to);
            nose.set(0,0,-1).applyQuaternion(rotation.fromArray(candidate.rotation));
            const facing = nose.dot(to.sub(from).normalize());
            const cost = distance / candidate.speed + (1 - facing) * .65 +
                (blocked ? 3 : 0) + (1 - candidate.hull / candidate.maxHull) * 2;
            if (cost < best) {
                best = cost;
                call.helper = candidate;
            }
        }
        if (!call.helper) return;
        call.tried.add(call.helper.id);
        if (tick !== call.at && !bots.has(call.helper.id)) {
            this.world.events.push({type:'radio', call:mark?'mark':'help', team:caller.team,
                ownerId:caller.id, targetId:mark?.id ?? caller.id, helperId:call.helper.id, offer:true});
        }
        call.deadline = Math.min(call.expires, tick + (bots.has(call.helper.id) ? ANSWER : OFFER));
    }

    accept(call) {
        const {tick, events, bots} = this.world;
        const {caller, helper, mark} = call;
        call.accepted = true;
        call.expires = tick + ASSIST;
        const bot = bots.get(helper.id);
        if (bot) {
            helper.coverId = mark ? null : caller.id;
            helper.markId = mark?.id;
            helper.markUntil = call.expires * MATCH_STEP;
            bot.nextScan = 0;
        }
        events.push({type:'radio', call:mark ? 'engage' : 'cover', team:caller.team,
            ownerId:helper.id, targetId:mark?.id ?? caller.id, requesterId:caller.id, bot:!!bot});
    }

    release(call) {
        if (call.helper && call.accepted) {
            call.helper.coverId = call.helper.markId = null;
            call.helper.markUntil = 0;
        }
        call.helper = undefined;
        call.accepted = false;
    }

    step() {
        const {tick, match, bots, box} = this.world;
        for (const [id, call] of this.calls) {
            if (!this.valid(call)) {
                this.release(call);
                this.calls.delete(id);
                continue;
            }
            const helper = call.helper;
            if (helper) {
                const pilot = match.players.get(helper.id);
                if (!ready(pilot, tick) || pilot.actor !== helper || box?.state.carrier === helper.id ||
                    call.mark && !helper.receiver.tracks.has(call.mark.id)) this.release(call);
                else if (!call.accepted && tick >= call.deadline) {
                    if (bots.has(helper.id)) this.accept(call);
                    else this.release(call);
                }
            }
            if (!call.helper && !(tick % 6)) this.assign(call);
        }
    }

    // Only send contacts that this receiver actually tracks, even for marks.
    view(actor) {
        let calls;
        for (const {caller, helper, mark, accepted, at} of this.calls.values()) {
            if (actor.team !== caller.team || mark && !actor.receiver.tracks.has(mark.id)) continue;
            (calls ??= []).push({at, from:caller.id, to:helper?.id, target:mark?.id, accepted:!!accepted});
        }
        return calls;
    }
}
