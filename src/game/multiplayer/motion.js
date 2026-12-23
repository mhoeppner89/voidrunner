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
