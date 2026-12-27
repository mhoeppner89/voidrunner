import { MATCH_STEP } from './matchTiming.js';
import { Vector3 } from '../../../vendor/three.module.min.js';

const PICKUP = 46;
export const GATE_RADIUS = 115;
const loose = new Vector3(), delta = new Vector3(), segment = new Vector3();

// The host chooses real, open positions in the staged field, including on
// moons. Prefer a clear route to each gate and roughly opposite headings.
export function extractionRoute(world) {
    const {session,site,center,spawnOptions} = world;
    const field = site.instanceId ? session.activeFieldObstacles(site.instanceId) : [];
    const clear = (p,r) => session.siteSpotClear(site,p,field,r);
    const origin = spawnOptions.find(p=>p.distanceTo(center)<650 && clear(p,65)) ?? spawnOptions.find(p=>clear(p,38));
    if (!origin) return;
    let best = Infinity, route;
    const ends = spawnOptions.filter(p=>p.distanceTo(origin)>580 && p.distanceTo(center)<1450 && clear(p,GATE_RADIUS));
    for (let i=0;i<ends.length;i++) {
        const a=ends[i], da=a.distanceTo(origin);
        for (let j=i+1;j<ends.length;j++) {
            const b=ends[j], db=b.distanceTo(origin);
            if(a.distanceTo(b)<1000)continue;
            const score=Math.abs(da-db)*3+Math.abs(da-860)+Math.abs(db-860)+(da+db-a.distanceTo(b))*2;
            if(score>=best)continue;
            const penalty=site.instanceId && (session.lineBlocked(origin,a)||session.lineBlocked(origin,b)) ? 500 : 0;
            if(score+penalty>=best)continue;
            best=score+penalty;
            route={origin:origin.toArray(),red:a.toArray(),blue:b.toArray()};
        }
    }
    return route;
}

export class BlackBox {
    constructor(world,route){
        this.world=world;
        this.route=route;
        this.reset(0);
    }
    reset(wait){
        this.state={position:this.route.origin, sealed:true, carrier:null, unlock:this.world.tick+wait};
        this.idleUntil=Infinity;
    }
    announce(action,actor){
        this.world.events.push({type:'box',action,ownerId:actor?.id,team:actor?.team});
        this.world.rosterDirty=true;
    }
    // A hit on the salvage casing must precede any wall or hull hit.
    trace(from,to,hit){
        if(!this.state.sealed || this.world.tick<this.state.unlock)return hit;
        segment.subVectors(to,from);
        delta.fromArray(this.state.position).sub(from);
        const length=segment.lengthSq(), dot=delta.dot(segment);
        const disc=dot*dot-length*(delta.lengthSq()-22*22);
        if(disc<0||length===0)return hit;
        const t=Math.max(0,(dot-Math.sqrt(disc))/length);
        if(dot+Math.sqrt(disc)<0 || t>1 || t>=(hit?.t??Infinity))return hit;
        return {t,box:true};
    }
    release(actor){
        if(!this.state.sealed)return;
        this.state.sealed=false;
        this.announce('open',actor);
    }
    drop(actor){
        if(this.state.carrier!==actor.id)return;
        this.state={carrier:null,position:[...actor.position],sealed:false,unlock:this.world.tick+30};
        this.idleUntil=this.world.tick+60*25;
        this.announce('drop',actor);
    }
    step(actors){
        const {world,state,route}=this;
        if(world.tick<state.unlock)return;
        if(state.carrier){
            const carrier=world.match.players.get(state.carrier)?.actor;
            if(!carrier){this.reset(60);this.announce('reset');return;}
            const goal=loose.fromArray(route[carrier.team]);
            // Sweep across the plane in either direction. A ship skimming the
            // outside of the aperture cannot score by approaching the rim.
            const axis=delta.fromArray(route.origin).sub(goal).normalize();
            const p=segment.fromArray(carrier.position).sub(goal);
            const side=p.dot(axis);
            if(side*this.side<=0 && p.lengthSq()<=GATE_RADIUS**2){
                world.match.deliveries[carrier.team]++;
                world.match.players.get(carrier.id).deliveries++;
                this.announce('score',carrier);
                this.reset(120);
                if(world.match.deliveries[carrier.team]>=3)world.match.finish('extraction');
            }
            this.side=side;
            return;
        }
        if(world.tick>=this.idleUntil){this.reset(0);this.announce('reset');return;}
        if(state.sealed)return;
        loose.fromArray(state.position);
        let nearest, range=PICKUP**2;
        for(const actor of actors){
            if(actor.hull<=0)continue;
            const pos=delta.fromArray(actor.position),d=pos.distanceToSquared(loose);
            if(d>=range || (world.site.instanceId && world.session.lineBlocked(pos,loose)))continue;
            range=d; nearest=actor;
        }
        if(nearest){
            state.carrier=nearest.id;
            this.side=segment.fromArray(nearest.position).sub(loose.fromArray(route[nearest.team]))
                .dot(delta.fromArray(route.origin).sub(loose));
            this.announce('take',nearest);
        }
    }
    // One runner per side. The other fighter keeps its combat tactics.
    goal(actor,ships,out){
        const {state,route}=this;
        if(state.carrier===actor.id){
            const goal=out.fromArray(route[actor.team]);
            return goal.addScaledVector(delta.copy(goal).sub(loose.fromArray(route.origin)).normalize(),this.side>0?65:-65);
        }
        if(state.carrier)return;
        const pos=out.fromArray(state.position);
        // A bot already covering a pilot cannot collect the loose case.
        const time=this.world.tick*MATCH_STEP;
        const runner=ships.find(p=>p.team===actor.team && p.hull>0 && !(p.markUntil>time));
        if(actor===runner || !this.world.bots.has(runner?.id))return pos;
    }
}
