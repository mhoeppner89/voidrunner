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
// A scattergun can launch 28 pellets in one tick. Send the shared weapon
// data once per burst while retaining every individual trajectory. Guided
// missiles still have a live pose in each disposable snapshot.
function serial(id) {
    if (typeof id !== 'string' || !id.startsWith('p-')) return id;
    const n = Number(id.slice(2));
    return Number.isSafeInteger(n) && 'p-' + n === id ? n : id;
}
const boltId = value => typeof value === 'number' ? 'p-' + value : value;

export function packBolts(shots, shared) {
    // All continuing pilots usually get the same shot objects. A reconnect
    // may need older shots as well, so compare the entries before reusing.
    if (shared?.shots?.length === shots.length && shots.every((shot, i) => shot === shared.shots[i]))
        return shared.bursts;
    const bursts = [];
    let last, burst;
    for (const shot of shots) {
        if (!last || last.ownerId !== shot.ownerId || last.targetId !== shot.targetId ||
            last.kind !== shot.kind || last.weaponId !== shot.weaponId || last.tint !== shot.tint ||
            last.tick !== shot.tick || last.life !== shot.life) {
            burst = [shot.ownerId, shot.targetId, shot.kind, shot.weaponId, shot.tint, shot.tick, shot.life];
            bursts.push(burst);
            last = shot;
        }
        burst.push(serial(shot.id), shot.position, shot.velocity);
    }
    if (shared) {
        shared.shots = shots;
        shared.bursts = bursts;
    }
    return bursts;
}

// Keep each contact self-contained at 20 Hz. Outside the fight omit private
// instrument readings and round positions to the nearest 0.01 km.
// A lost packet cannot leave an invisible ship, a stale lock or a stuck pose.
const coarse = n => Math.round(n * 100) / 100;
const component = n => Math.round(n * 10000) / 10000;
function distantPilot(a) {
    return {
        id:a.id, name:a.name, team:a.team, life:a.life, shipId:a.shipId, variant:a.variant, scale:a.scale,
        position:a.position.map(coarse), velocity:a.velocity.map(coarse), rotation:a.rotation.map(component),
        throttle:coarse(a.throttle), afterburning:a.afterburning, dark:a.dark,
        shield:a.shield, maxShield:a.maxShield, hull:a.hull, maxHull:a.maxHull,
        identifiedByPlayer:a.identifiedByPlayer, scanned:a.scanned,
    };
}
function distant(a, viewer, frame, range) {
    if (!viewer || a === viewer || a.justDeployed || a.deployTicks || a.scanned ||
        a.id === viewer.targetId || a.targetId === viewer.id || a.id === frame.box?.carrier ||
        frame.calls?.some(c=>c.from===a.id || c.to===a.id || c.target===a.id)) return false;
    const p=a.position, v=viewer.position;
    return (p[0]-v[0])**2 + (p[1]-v[1])**2 + (p[2]-v[2])**2 > range*range;
}

export class MotionWriter {
    bolts = new Set();
    _boltStamp = new Map();
    _stamp = 0;
    pressure = 0;
    congestedUntil = 0;
    encode(snapshot, shared, viewerId) {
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
        const viewer = viewerId && actors.find(a => a.id === viewerId);
        const pressure = tick < this.congestedUntil ? 2 : this.pressure;
        const range = pressure === 2 ? 500 : pressure === 1 ? 780 : 1150;
        const packedActors = new Array(actors.length);
        for (let i = 0; i < actors.length; i++) {
            const a = actors[i];
            if (distant(a, viewer, snapshot, range)) {
                packedActors[i] = distantPilot(a);
                continue;
            }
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
        // Keep the full set in every sample so a lost frame never leaves
        // stale projectiles behind. The prefix is implicit on the wire.
        if (shared && shared.sourceIds !== ids) {
            shared.sourceIds = ids;
            shared.serials = ids.map(serial);
        }
        return { fresh, motion: { ...rest, tick, actors: packedActors, projectiles: guided, ids: shared ? shared.serials : ids.map(serial) } };
    }
}

export class MotionReader {
    bolts = new Map();
    _records = new Map();
    _stamp = 0;
    receiveBursts(bursts) {
        for (const burst of bursts) {
            const [ownerId, targetId, kind, weaponId, tint, tick, life] = burst;
            for (let i = 7; i + 2 < burst.length; i += 3) {
                this.addBolt({ id: boltId(burst[i]), ownerId, targetId: targetId ?? undefined, kind, weaponId,
                    tint: tint ?? undefined, tick, life, position: burst[i + 1], velocity: burst[i + 2] });
            }
        }
    }
    addBolt(shot) {
        this.bolts.set(shot.id, shot);
        this._records.set(shot.id, { id: shot.id, shot, seen: 0, out: null });
    }
    receive(shots) {
        for (const shot of shots) this.addBolt(shot);
    }
    decode(snapshot, reuse = false) {
        if (!this._records.size) return snapshot;
        const { tick, ids, projectiles } = snapshot;
        const stamp = ++this._stamp;
        const records = this._records;
        for (let i = 0; i < ids.length; i++) {
            const rec = records.get(boltId(ids[i]));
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
        this.pressure = 0;
        this.gaps = 0;
        this.quietSince = -Infinity;
    }
    receive(tick, now) {
        const sample = tick - now * .06;
        const restart = this.tick < 0 || tick - this.tick > 12 || now - this.arrival > 250;
        let missed = 0;
        if (!this.host && this.tick >= 0) {
            // The sender publishes once per three-step bucket. Count only
            // missed buckets or real delivery stalls, not 2/4 tick pairs.
            missed = Math.floor(tick/3) - Math.floor(this.tick/3) - 1;
            const gap = now - this.arrival;
            if (missed > 0 || gap >= 95) {
                this.gaps = now-this.quietSince < 1800 ? this.gaps + 1 : 1;
                this.quietSince = now;
                if (this.gaps >= 2) this.pressure = Math.max(this.pressure,
                    missed >= 2 || gap >= 140 || this.gaps >= 4 ? 2 : 1);
            } else if (this.pressure && now - this.quietSince > 3000) {
                this.pressure--;
                this.quietSince = now;
                this.gaps = 0;
            }
        }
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
            if (!this.host && (missed > 0 || now - this.arrival >= 95)) {
                if (now - this.lastGap <= 1800) {
                    // Even with no packet loss, repeated bursts can drain
                    // the 40 ms cushion. If the last draw had less than a
                    // tick of motion left, allow one extra tick next time.
                    const starved = this.reserve >= 2.4 && this.tick - this.cursor < 1;
                    this.reserve = Math.max(this.reserve, missed >= 2 ? 4.5 : starved ? 3.4 : 2.4);
                }
                this.lastGap = now;
            } else if (this.reserve && now - this.lastGap > 1000) {
                this.reserve = Math.max(0, this.reserve - (now - this.arrival) * (this.reserve > 2.4 ? .003 : .0012));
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
