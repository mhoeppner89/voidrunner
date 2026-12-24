import {Quaternion} from 'three';

// Straight shots need only their starting state. Reliable batches establish
// trajectories; a disposable snapshot names the survivors (including piercing
// shots). Lost or late samples never decide damage or bring a dead bolt back.
const rounded = n => Math.round(n*1000)/1000;
const compact = p => p.map(rounded);
export class MotionWriter {
    bolts=new Set();
    encode(snapshot) {
        const {actors,projectiles,tick,...rest}=snapshot;
        const fresh=[], guided=[], ids=[];
        for(const shot of projectiles){
            if(shot.launcherId){
                guided.push({...shot,position:compact(shot.position),velocity:compact(shot.velocity)});
                continue;
            }
            ids.push(shot.id);
            if(!this.bolts.has(shot.id)){
                fresh.push({...shot,position:compact(shot.position),velocity:compact(shot.velocity),tick});
            }
        }
        this.bolts=new Set(ids);
        return {fresh,motion:{...rest,tick,actors:actors.map(a=>({...a,position:compact(a.position),
            velocity:compact(a.velocity),angularVelocity:compact(a.angularVelocity)})),projectiles:guided,ids}};
    }
}

export class MotionReader {
    bolts=new Map();
    receive(shots) {
        for(const shot of shots)this.bolts.set(shot.id,shot);
    }
    decode(snapshot) {
        const {tick,ids,projectiles}=snapshot;
        for(const [id,shot] of this.bolts){
            if(shot.tick>tick)continue;
            const elapsed=(tick-shot.tick)/60;
            if(elapsed>=shot.life || !ids.includes(id)){this.bolts.delete(id);continue;}
            projectiles.push({...shot,life:shot.life-elapsed,
                position:shot.position.map((p,i)=>p+shot.velocity[i]*elapsed)});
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

// One track per continuously visible life or projectile. Keep references to
// immutable network transforms, separate from the renderer's writable pose.
export class MotionTrack {
    frames = [];
    push(tick, pose) {
        const frame = this.frames.length === 4 ? this.frames.shift() : {};
        frame.tick = tick;
        frame.position = pose.position;
        frame.rotation = pose.rotation;
        this.frames.push(frame);
    }
    sample(tick, out, offset=0, rotation) {
        const frames = this.frames;
        let i = frames.length - 1;
        while (i > 0 && frames[i].tick > tick) i--;
        const a = frames[i], b = frames[i+1] ?? a;
        const fraction = a === b ? 0 : Math.max(0, (tick-a.tick)/(b.tick-a.tick));
        for (let j=0;j<3;j++) out[offset+j] = a.position[j] + (b.position[j]-a.position[j])*fraction;
        if (rotation) Quaternion.slerpFlat(rotation,0,a.rotation,0,b.rotation,0,fraction);
    }
}
