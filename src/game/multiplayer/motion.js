import {Quaternion} from 'three';

// Straight shots need only their starting state. Reliable batches establish
// trajectories; a disposable snapshot names the survivors (including piercing
// shots). Lost or late samples never decide damage or bring a dead bolt back.
const rounded = n => Math.round(n * 1000) / 1000;
function compact(p) {
    return p.length === 3
        ? [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000, Math.round(p[2] * 1000) / 1000]
        : p.map(rounded);
}
export class MotionWriter {
    bolts = new Set();
    _boltStamp = new Map();
    _stamp = 0;
    encode(snapshot, shared) {
        const { actors, projectiles, tick, ...rest } = snapshot;
        const fresh = [];
        const stamp = ++this._stamp;
        const boltStamp = this._boltStamp;
        const bolts = this.bolts;
        let guided, ids;
        if (shared && shared.projectiles === projectiles) {
            guided = shared.guided;
            ids = shared.ids;
            const boltSources = shared.boltSources;
            const compactedFresh = shared.compactedFresh;
            for (let i = 0; i < ids.length; i++) {
                const id = ids[i];
                if (!boltStamp.has(id)) {
                    bolts.add(id);
                    let packed = compactedFresh.get(id);
                    if (!packed) {
                        const shot = boltSources[i];
                        packed = { ...shot, position: compact(shot.position), velocity: compact(shot.velocity), tick };
                        compactedFresh.set(id, packed);
                    }
                    fresh.push(packed);
                }
                boltStamp.set(id, stamp);
            }
        } else {
            guided = [];
            ids = [];
            const boltSources = shared ? [] : null;
            const compactedFresh = shared ? new Map() : null;
            for (let i = 0; i < projectiles.length; i++) {
                const shot = projectiles[i];
                if (shot.launcherId) {
                    guided.push({ ...shot, position: compact(shot.position), velocity: compact(shot.velocity) });
                    continue;
                }
                const id = shot.id;
                ids.push(id);
                if (boltSources) boltSources.push(shot);
                if (!boltStamp.has(id)) {
                    bolts.add(id);
                    const packed = { ...shot, position: compact(shot.position), velocity: compact(shot.velocity), tick };
                    if (compactedFresh) compactedFresh.set(id, packed);
                    fresh.push(packed);
                }
                boltStamp.set(id, stamp);
            }
            if (shared) {
                shared.projectiles = projectiles;
                shared.guided = guided;
                shared.ids = ids;
                shared.boltSources = boltSources;
                shared.compactedFresh = compactedFresh;
            }
        }
        if (boltStamp.size > ids.length) {
            for (const [id, seen] of boltStamp) {
                if (seen === stamp) continue;
                boltStamp.delete(id);
                bolts.delete(id);
            }
        }
        const actorVecs = shared ? (shared.actorVecs ??= new Map()) : null;
        const packedActors = new Array(actors.length);
        for (let i = 0; i < actors.length; i++) {
            const a = actors[i];
            let vecs = actorVecs?.get(a.id);
            if (!vecs || vecs.srcPos !== a.position) {
                vecs = {
                    srcPos: a.position,
                    position: compact(a.position),
                    velocity: compact(a.velocity),
                    angularVelocity: compact(a.angularVelocity),
                };
                actorVecs?.set(a.id, vecs);
            }
            packedActors[i] = {
                ...a,
                position: vecs.position,
                velocity: vecs.velocity,
                angularVelocity: vecs.angularVelocity,
            };
        }
        return { fresh, motion: { ...rest, tick, actors: packedActors, projectiles: guided, ids } };
    }
}

export class MotionReader {
    bolts = new Map();
    _records = new Map();
    _stamp = 0;
    receive(shots) {
        for (let i = 0; i < shots.length; i++) {
            const shot = shots[i];
            this.bolts.set(shot.id, shot);
            this._records.set(shot.id, { id: shot.id, shot, seen: 0, out: null });
        }
    }
    decode(snapshot, reuse = false) {
        if (!this._records.size) return snapshot;
        const { tick, ids, projectiles } = snapshot;
        const stamp = ++this._stamp;
        const records = this._records;
        for (let i = 0; i < ids.length; i++) {
            const rec = records.get(ids[i]);
            if (rec) rec.seen = stamp;
        }
        for (const rec of records.values()) {
            const shot = rec.shot;
            if (shot.tick > tick) continue;
            const elapsed = (tick - shot.tick) / 60;
            if (elapsed >= shot.life || rec.seen !== stamp) {
                records.delete(rec.id);
                this.bolts.delete(rec.id);
                continue;
            }
            const p = shot.position, v = shot.velocity;
            const x = p[0] + v[0] * elapsed;
            const y = p[1] + v[1] * elapsed;
            const z = p[2] + v[2] * elapsed;
            if (reuse) {
                let out = rec.out;
                if (!out) {
                    out = rec.out = { ...shot, position: [x, y, z] };
                } else {
                    const op = out.position;
                    op[0] = x;
                    op[1] = y;
                    op[2] = z;
                }
                out.life = shot.life - elapsed;
                projectiles.push(out);
            } else {
                projectiles.push({ ...shot, life: shot.life - elapsed, position: [x, y, z] });
            }
        }
        return snapshot;
    }
}

// A snapshot is produced every three simulation ticks. The arrival gap is
// not its duration. Keep a short history on the host's clock so early packets
// can't skip the end of a turn and late packets don't restart the animation.
export class MotionClock {
    constructor(host=false) {
        this.host = host;
        this.base = host ? 3.25 : 3.75;
        this.tick = -1;
        this.jitter = 0;
    }
    receive(tick, now) {
        const sample = tick - now * .06;
        const restart = this.tick < 0 || tick - this.tick > 12 || now - this.arrival > 250;
        if (restart) {
            this.lastGap = -Infinity;
            this.reserve = 0;
            this.offset = sample;
            this.jitter = 0;
            this.cursor = Math.max(this.cursor ?? 0, tick - this.base);
            this.last = now;
        } else {
            // A single late packet should not slow a healthy connection.
            // Wi-Fi can deliver several snapshots together without dropping
            // a single tick. Repeated gaps of about two packet intervals
            // need the same 40 ms cushion as actual packet loss.
            // Ease it out after a quiet second, independent of render rate.
            if (!this.host && (tick - this.tick >= 6 || now - this.arrival >= 95)) {
                if (now - this.lastGap <= 1800) this.reserve = 2.4;
                this.lastGap = now;
            } else if (this.reserve && now - this.lastGap > 1000) {
                this.reserve = Math.max(0, this.reserve - (now - this.arrival) * .0012);
            }
            // Clock drift is slow. A delayed packet should have little say
            // over the playhead, especially after a burst of queued packets.
            const error = sample - this.offset;
            this.jitter += (Math.min(1.75, Math.abs(error)) - this.jitter) * .12;
            // After a stall the first packet can be the oldest in a queue.
            // A newer tick more than a snapshot ahead proves our estimate
            // is stale. Catch up without discarding the intervening poses.
            if (error > 3) {
                this.offset = sample;
                this.cursor = Math.max(this.cursor, tick - this.base - this.jitter - this.reserve);
                this.last = now;
            } else {
                this.offset += Math.max(-1, Math.min(1, error)) * .12;
            }
        }
        this.arrival = now;
        this.tick = tick;
        return restart;
    }
    read(now) {
        const elapsed = Math.max(0, now - this.last) * .06;
        this.last = Math.max(this.last, now);
        const target = now * .06 + this.offset - this.base - this.jitter - this.reserve;
        const error = target - (this.cursor + elapsed);
        // Ease the rate, never rewind or predict through an obstacle. A real
        // interruption should resume promptly instead of replaying the pause.
        const adjust = Math.min(elapsed * .1, Math.abs(error) * .15);
        const next = this.cursor + elapsed + Math.sign(error) * adjust;
        // Four consecutive poses span nine ticks. After a burst the oldest
        // pose would otherwise be repeated until the clock reached it.
        this.cursor = Math.min(this.tick, Math.max(next, target - 3, this.tick - 9));
        return this.cursor;
    }
}

// One track per continuously visible life or projectile. Copies incoming
// network poses into fixed per-frame slots so callers never alias live state.
export class MotionTrack {
    frames = [];
    clear() {
        this.frames.length = 0;
    }
    push(tick, pose) {
        const frames = this.frames;
        let frame;
        if (frames.length === 4) {
            frame = frames[0];
            frames[0] = frames[1];
            frames[1] = frames[2];
            frames[2] = frames[3];
            frames[3] = frame;
        } else {
            frame = { tick: 0, position: [0, 0, 0], rotation: undefined };
            frames.push(frame);
        }
        frame.tick = tick;
        const p = pose.position, fp = frame.position;
        fp[0] = p[0];
        fp[1] = p[1];
        fp[2] = p[2];
        const r = pose.rotation;
        if (r) {
            let fr = frame.rotation;
            if (!fr) fr = frame.rotation = [0, 0, 0, 1];
            fr[0] = r[0];
            fr[1] = r[1];
            fr[2] = r[2];
            fr[3] = r[3];
        } else {
            frame.rotation = undefined;
        }
    }
    sample(tick, out, offset = 0, rotation) {
        const frames = this.frames;
        let i = frames.length - 1;
        while (i > 0 && frames[i].tick > tick) i--;
        const a = frames[i], b = frames[i + 1] ?? a;
        const ap = a.position;
        if (a === b) {
            out[offset] = ap[0];
            out[offset + 1] = ap[1];
            out[offset + 2] = ap[2];
            if (rotation) {
                const ar = a.rotation;
                rotation[0] = ar[0];
                rotation[1] = ar[1];
                rotation[2] = ar[2];
                rotation[3] = ar[3];
            }
            return;
        }
        const fraction = Math.max(0, (tick - a.tick) / (b.tick - a.tick));
        const bp = b.position;
        out[offset] = ap[0] + (bp[0] - ap[0]) * fraction;
        out[offset + 1] = ap[1] + (bp[1] - ap[1]) * fraction;
        out[offset + 2] = ap[2] + (bp[2] - ap[2]) * fraction;
        if (rotation) Quaternion.slerpFlat(rotation, 0, a.rotation, 0, b.rotation, 0, fraction);
    }
}
