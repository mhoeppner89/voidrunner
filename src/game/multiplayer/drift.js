import { Vector3 } from '../../../vendor/three.module.min.js';
import { extractionRoute, GATE_RADIUS } from './blackBox.js';
import { DRIFT_CARGO } from './driftHangar.js';

const forward = new Vector3(0,0,-1), tmpGoal = new Vector3();
const point = new Vector3(), offset = new Vector3();
const CHARGE = 25 * 60, WINDOW = 20 * 60;
export const CONTACT_RANGE = 260;
export const HOLD = 4;
export const cargoValue = cargo => cargo.reduce((sum,id)=>sum+DRIFT_CARGO[id].price,0);

// Sector changes ride the reliable roster channel. No cargo coordinates, timers
// or inventories are repeated in the high-frequency motion stream.
export class Drift {
    constructor(world) {
        this.world = world;
        this.serial = 0;
        this.previous = new Map();
    }

    stage() {
        const {session,site,match,spawnOptions,rotation,center} = this.world;
        const route = extractionRoute(this.world);
        if (!route) return false;
        const origin = new Vector3().fromArray(route.origin);
        const gates = [route.red,route.blue].map((position,i)=>({
            id:i?'B':'A',position,axis:origin.clone().sub(point.fromArray(position)).normalize().toArray(),
        }));
        this.sector = match.sector = {gates,loot:[],active:null};
        const field = session.activeFieldObstacles(site.instanceId);
        const launches = match.connectedPlayers().filter(p=>p.sortie).map(p=>new Vector3().fromArray(p.actor.position));
        const free = p => !launches.some(start=>start.distanceToSquared(p)<140**2)
            && center.distanceTo(p)<1510 && session.siteSpotClear(site,p,field,36)
            && !gates.some(g=>p.distanceTo(point.fromArray(g.position))<155)
            && !this.sector.loot.some(l=>p.distanceTo(point.fromArray(l.position))<125);
        this.drop('blackbox',route.origin);
        // Give each launch a clear first run, even inside the broken flight deck.
        for (const {actor} of match.connectedHumans()) {
            const start = new Vector3().fromArray(actor.position);
            const aim = origin.clone().sub(start).normalize();
            const p = [origin,...spawnOptions].map(v=>v.clone().sub(start).normalize())
                .sort((a,b)=>Math.abs(.90-aim.dot(a))-Math.abs(.90-aim.dot(b)))
                .map(v=>v.multiplyScalar(205).add(start))
                .find(v=>v.distanceTo(start)>150 && free(v) && !session.lineBlocked(start,v));
            if (!p) continue;
            this.drop('circuits',p.toArray());
            rotation.setFromUnitVectors(forward,p.sub(start).normalize()).toArray(actor.rotation);
        }
        const options = spawnOptions.filter(free).sort((a,b)=>origin.distanceTo(a)-origin.distanceTo(b));
        for (const item of ['cipher','utility:recovery-shield','core','gun:ripper','core','cells','cells','circuits']) {
            const p = options.find(free);
            if (p) this.drop(item,p.toArray());
        }
        return true;
    }

    drop(item,position) {
        this.sector.loot.push({id:++this.serial,item,position:[...position]});
    }

    event(action,ownerId,item) {
        this.world.rosterDirty = true;
        this.world.events.push({type:'drift',action,ownerId,item,gate:this.sector.active?.id});
    }

    destroyed(pilot,actor) {
        for (const item of pilot.sortie?.cargo ?? []) this.drop(item,actor.position);
        const {guns,utility} = pilot.starterGear;
        if (guns) this.drop('gun:'+guns,actor.position);
        if (utility) this.drop('utility:'+utility,actor.position);
        if (pilot.team==='talons') this.drop('cipher',actor.position);
        this.world.rosterDirty = true;
        this.world.match.checkEvacuation();
    }

    depart(id) {
        const p = this.world.match.players.get(id);
        if (!this.sector || !p?.alive || !p.sortie) return;
        p.sortie.outcome = 'lost';
        const actor = p.actor;
        p.alive = false;
        p.actor = null;
        this.destroyed(p,actor);
    }

    activate(id,gateId,burn) {
        const {match,tick,session} = this.world;
        const p = match.players.get(id);
        const {active,gates} = this.sector;
        const gate = gates.find(g=>g.id===gateId);
        if (match.phase!=='playing' || !gate || !p?.actor || !p.sortie || p.actor.deployUntilTick>=tick) return;
        point.fromArray(gate.position);
        offset.fromArray(p.actor.position);
        if (point.distanceTo(offset)>CONTACT_RANGE || session.lineBlocked(point,offset)) return;
        if (!active && !burn) {
            this.previous.clear();
            this.sector.active = {id:gateId,until:tick+CHARGE,open:false};
            this.event('power',id);
        } else if (burn===true && active?.id===gateId && !active.open && !active.burnt) {
            const i = p.sortie.cargo.indexOf('core');
            if (i<0) return;
            p.sortie.cargo.splice(i,1);
            active.burnt = true;
            active.until = Math.max(tick,active.until-15*60);
            this.event('burn',id);
        }
    }

    goal(actor,out,enemy) {
        const {active,gates,loot} = this.sector;
        const {match,tick} = this.world;
        const pilot = match.players.get(actor.id);
        // In solo, Latch races the player to real salvage. He has to fly his
        // haul back through the same gate and drops it if intercepted.
        if (pilot.bot && pilot.sortie) {
            const cargo = pilot.sortie.cargo;
            point.fromArray(actor.position);
            const flee = cargo.length && (active || cargo.length>=2 || actor.hull<actor.maxHull*.6 || tick>60*70);
            if (!flee && enemy && actor.combatThreatUntil>tick/60) return;
            if (!flee && loot.length) {
                let best=Infinity, pick;
                for (const l of loot) {
                    const d = point.distanceToSquared(tmpGoal.fromArray(l.position));
                    const cost = d / DRIFT_CARGO[l.item].price;
                    if (cost<best) { best=cost; pick=l; }
                }
                return out.fromArray(pick.position);
            }
            const gate = active ? gates.find(g=>g.id===active.id) : gates.reduce((a,b)=>
                point.distanceToSquared(tmpGoal.fromArray(a.position))<point.distanceToSquared(tmpGoal.fromArray(b.position))?a:b);
            out.fromArray(gate.position);
            if (!active && point.distanceToSquared(out)<CONTACT_RANGE**2) this.activate(actor.id,gate.id);
            if (active && !active.open && !active.burnt && cargo.includes('core') && point.distanceToSquared(out)<CONTACT_RANGE**2)
                this.activate(actor.id,gate.id,true);
            if (active?.open && point.distanceToSquared(out)<155**2) {
                tmpGoal.fromArray(gate.axis);
                out.addScaledVector(tmpGoal,point.sub(out).dot(tmpGoal)>0?-70:70);
            }
            return out;
        }
        if (enemy || actor.team!=='talons') return;
        const target = active ? gates.find(g=>g.id===active.id) : loot.find(l=>l.item==='blackbox') ?? loot[0];
        if (target) return out.fromArray(target.position);
    }

    step(actors) {
        const {match,tick,session} = this.world;
        const {loot,gates,active} = this.sector;
        if (match.remainingSeconds<=45 && !active?.final) {
            if (!active) this.previous.clear();
            this.sector.active = {id:active?.id??'B',open:true,final:true};
            this.event('final');
        } else if (active && tick>=active.until) {
            if (active.open) {
                this.event('close');
                this.sector.active = null;
            } else {
                active.open = true;
                active.until = tick+WINDOW;
                this.event('open');
            }
        }
        const gate = gates.find(g=>g.id===this.sector.active?.id);
        for (const actor of actors) {
            const pilot = match.players.get(actor.id);
            if (!pilot?.sortie || pilot.actor!==actor) continue;
            const cargo = pilot.sortie.cargo;
            point.fromArray(actor.position);
            for (const crate of loot) {
                offset.fromArray(crate.position);
                if (offset.distanceToSquared(point)>50**2 || session.lineBlocked(point,offset)) continue;
                if (cargo.length===HOLD) {
                    const low = cargo.reduce((a,b)=>DRIFT_CARGO[a].price<=DRIFT_CARGO[b].price?a:b);
                    if (DRIFT_CARGO[low].price>=DRIFT_CARGO[crate.item].price) continue;
                    cargo.splice(cargo.indexOf(low),1);
                    this.drop(low,crate.position);
                }
                cargo.push(crate.item);
                loot.splice(loot.indexOf(crate),1);
                this.event('take',actor.id,crate.item);
                break;
            }
            if (!gate) continue;
            offset.fromArray(gate.position).sub(point);
            const [x,y,z] = gate.axis;
            const side = x*offset.x+y*offset.y+z*offset.z;
            const previous = this.previous.get(actor.id);
            if (side!==0) this.previous.set(actor.id,side);
            if (!this.sector.active.open || !(previous*side<0) || offset.lengthSq()>GATE_RADIUS**2) continue;
            pilot.sortie.outcome = 'extracted';
            pilot.alive = false;
            pilot.actor = null;
            this.world.inputs.delete(actor.id);
            this.world.bots.delete(actor.id);
            this.event('out',actor.id);
            match.checkEvacuation();
        }
    }
}
