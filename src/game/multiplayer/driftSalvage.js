import {Vector3} from '../../../vendor/three.module.min.js';
import {addEmissionHeat} from '../sensors.js';
import {HARDWARE_RADIUS, MAJOR_SITES, WORK_RANGE, cacheCommand, dist2, workSeconds} from './driftRules.js';
import {bearing} from './driftSurvey.js';

const a = new Vector3(), b = new Vector3(), ray=new Vector3(), delta=new Vector3();
const spread=new Vector3(), end=new Vector3();
const parts=['gun:ripper','utility:recovery-shield','utility:capacitor-bank','utility:thrusters-mk2'];
const pick=(list,rng)=>list[Math.floor(rng()*list.length)];

// All salvage is physically present before arrival, even the ship whose
// emergency batteries will eventually bring its transmitter back online.
export class DriftSalvage {
    constructor(raid,random) {
        this.raid=raid;
        this.jobs=new Map();
        const pockets=raid.layout.sites.filter(s=>!MAJOR_SITES.includes(s.id));
        const tugSite=pick(pockets,random);
        const cargoSite=pick(pockets.filter(p=>p!==tugSite),random);
        this.blackBoxSite=pick(MAJOR_SITES,random);
        const main=pick(['carrier','battleship'],random);
        for (const site of raid.layout.sites) {
            const {slots,id}=site;
            const major=MAJOR_SITES.includes(id);
            raid.drop(major ? pick(['core','circuits','cells'],random) : 'circuits',slots[0],id);
            if(major){
                if(id==='carrier'||id==='battleship'){
                    const relay=this.add('relay',site,1,['cells']);
                    if(main===id)this.generator=relay;
                } else this.add('pallet',site,1,['core']);
                const contents=id===this.blackBoxSite ? ['blackbox',pick(parts,random)]
                    : [pick(parts,random),pick(['core','cipher','circuits'],random)];
                this.add('vault',site,2,contents);
            } else {
                this.add('pallet',site,1,[pick(['cells','cells','core','circuits'],random)]);
                if(site===tugSite)this.tug=this.add('tug',site,2,['cipher']);
                if(site===cargoSite)this.freighter=this.add('freighter',site,2,['core','utility:thrusters-mk2']);
            }
        }
        // Every sortie has one rescue or reactor incident and one different
        // change of conditions. No random rolls while simulation is running.
        const first=pick(['distress','reactor','storm'],random);
        const second=pick(['distress','reactor','storm'].filter(id=>id!==first),random);
        this.stormSite=pick(MAJOR_SITES,random);
        this.schedule=[{kind:first,at:790-Math.floor(random()*55)},{kind:second,at:565-Math.floor(random()*80)}];
        this.record=Math.floor(random()*3);
    }

    add(kind,site,slot,items) {
        const position=site.slots[slot];
        const object={id:kind+'-'+site.id,site:site.id,position,kind,items,
            axis:bearing(position,site.position),strength:kind==='vault'?7:2};
        this.raid.sector.objects.push(object);
        return object;
    }

    incident() {
        const {sector,world,layout}=this.raid;
        const remaining=world.match.remainingSeconds;
        const next=this.schedule[0];
        if(next && remaining<=next.at){
            this.schedule.shift();
            let {kind}=next;
            if(kind==='distress' && this.freighter.open){
                // A freighter whose batteries were already restored cannot
                // call for a second rescue. Keep this raid's events distinct.
                kind=['storm','reactor'].find(k=>k!==this.previous && k!==this.schedule[0]?.kind);
            }
            this.previous=kind;
            const object=kind==='reactor'?this.generator:kind==='distress'?this.freighter:null;
            const site=object?.site??this.stormSite;
            if(object){
                object.active=true;
                object.before={open:object.open,items:object.items};
                if(kind==='reactor'){
                    // An earlier log download doesn't consume the newly
                    // powered drive's recovery cycle.
                    if(!object.working)object.open=false;
                    object.items=['core','utility:recovery-shield'];
                } else object.items=[...object.items,'cipher'];
            }
            sector.activity={kind,site,position:layout.sites.find(s=>s.id===site).position,endsAt:next.at-150};
            this.raid.notify(null,'incident',{kind,site});
            if(object)this.raid.noise(kind,object.position,3200);
            world.rosterDirty=true;
        }
        if(sector.activity && remaining<=sector.activity.endsAt){
            for(const object of [this.generator,this.freighter]){
                object.active=false;
                // Let a ship that connected in time finish the transfer.
                if(!object.working)this.restore(object);
            }
            sector.activity=undefined;
            world.rosterDirty=true;
        }
    }

    restore(obj) {
        if(!obj.before)return;
        Object.assign(obj,obj.before);
        obj.before=undefined;
        this.raid.refreshNearby(obj.position);
    }

    // Only the closest surface on the actual shot segment may release a
    // clamp. Torpedoes, beams, scatter pellets and solid cover use one test.
    trace(from,to,hit,owner) {
        ray.subVectors(to,from);
        const length=ray.lengthSq();
        if(!length)return hit;
        let first=hit?.t??Infinity, surface;
        for(const rim of this.raid.exits.rims)first=rim.trace(from,to,first);
        const room=this.raid.director?.room;
        if(room)first=room.trace(from,to,first);
        for(const obj of this.raid.sector.objects){
            if(obj.kind==='bay')continue;
            if(obj.open && (obj.kind==='pallet' || obj.kind==='vault'))continue;
            const radius=HARDWARE_RADIUS[obj.kind];
            delta.fromArray(obj.position).sub(from);
            const dot=delta.dot(ray), d=delta.lengthSq()-radius*radius;
            if(dot<0 && d>0 || d>length && dot<d*.5)continue;
            const disc=dot*dot-length*d;
            if(disc<0)continue;
            const t=Math.max(0,(dot-Math.sqrt(disc))/length);
            if(t<=1 && t<first){surface=obj;first=t;}
        }
        if(!surface)return first<(hit?.t??Infinity)?{t:first}:hit;
        if(!surface.open && (surface.kind==='pallet'||surface.kind==='vault'||surface.kind==='sentry')){
            if(--surface.strength<=0)this.release(surface,owner,'breach');
            else if(!surface.damaged){
                surface.damaged=true;
                this.raid.notify(owner.id,'clamp',{kind:surface.kind});
                this.raid.noise('breach',surface.position,1800,owner.id);
            }
        }else if(surface.kind==='decoy')surface.expires=this.raid.world.tick;
        return {t:first};
    }

    command(pilot,obj,verb) {
        const {world,surveys}=this.raid;
        const {actor,sortie}=pilot;
        if(!this.inReach(actor,obj) || this.jobs.has(actor.id))return;
        if(obj.open && verb==='read' && (obj.kind==='relay'||obj.kind==='tug')){
            this.read(obj,actor,surveys.get(actor.id));
            return;
        }
        if(cacheCommand(obj,sortie.cargo,actor.id)!==verb)return;
        if(verb==='unlock'){
            sortie.cargo.splice(sortie.cargo.indexOf('cipher'),1);
            this.release(obj,actor,'unlock');
            world.rosterDirty=true;
        }else if(verb==='power'){
            obj.working=actor.id;
            obj.until=world.tick+60*workSeconds(obj.kind);
            this.jobs.set(actor.id,obj);
            this.raid.noise('cut',obj.position,2100,actor.id);
            this.raid.notify(actor.id,'work',{kind:obj.kind});
            this.raid.refreshNearby(obj.position);
        }
    }

    inReach(actor,obj) {
        return actor && dist2(actor.position,obj.position)<=WORK_RANGE**2
            && !this.raid.world.session.lineBlocked(a.fromArray(actor.position),b.fromArray(obj.position));
    }

    read(obj,actor,survey) {
        if(obj.kind==='relay' && !survey.story)survey.recorder(actor);
        if(obj.kind==='tug'){
            survey.story={phase:'resolved',record:this.record,site:this.blackBoxSite};
            this.raid.notify(actor.id,'manifest',{site:this.blackBoxSite,record:this.record});
            survey.dirty=true;
        }
    }

    release(obj,actor,verb) {
        const {world,surveys}=this.raid;
        if(obj.open)return;
        if(obj.working)this.jobs.delete(obj.working);
        obj.open=true;
        obj.working=obj.until=undefined;
        if(obj.active){
            obj.active=false;
            if(!this.raid.director)this.raid.sector.activity=undefined;
            world.rosterDirty=true;
        }
        obj.before=undefined;
        const survey=surveys.get(actor.id);
        if(survey)this.read(obj,actor,survey);
        this.raid.director?.released(obj,actor,verb);
        // Eject on the accessible side. The pilot has an unobstructed line
        // along this segment. Keep the drop outside the machinery's hull.
        a.fromArray(obj.position);
        b.fromArray(actor.position).sub(a);
        if(b.lengthSq()===0)b.fromArray(obj.axis);
        const edge=HARDWARE_RADIUS[obj.kind]+14;
        const reach=Math.min(edge,b.length());
        b.normalize();
        // Separate canisters across the clear face, so their rarity
        // lights remain distinct. Fall back to the tested line in a slit.
        spread.set(0,Math.abs(b.y)>.95?0:1,Math.abs(b.y)>.95?1:0).cross(b).normalize();
        for(let i=0;i<obj.items.length;i++){
            const pos=delta.copy(a).addScaledVector(b,reach);
            end.copy(pos).addScaledVector(spread,(i-(obj.items.length-1)/2)*21);
            if(!world.session.lineBlocked(pos,end))pos.copy(end);
            this.raid.drop(obj.items[i],pos.toArray(),obj.site);
        }
        obj.items=[];
        if(verb==='breach')this.raid.noise('breach',obj.position,2200,actor.id);
        if(survey)this.raid.notify(actor.id,verb,{kind:obj.kind});
        this.raid.refreshNearby(obj.position);
        if(world.match.players.get(actor.id)?.sortie)world.rosterDirty=true;
    }

    step() {
        const {world}=this.raid;
        if(!this.raid.director && world.tick%12===0)this.incident();
        for(const [id,obj] of this.jobs){
            const actor=world.match.players.get(id)?.actor;
            if(!this.inReach(actor,obj)){
                obj.working=obj.until=undefined;
                this.jobs.delete(id);
                if(!obj.active)this.restore(obj);
                this.raid.notify(id,'interrupted');
                this.raid.refreshNearby(obj.position);
            }else if(world.tick>=obj.until){
                this.release(obj,actor,'salvage');
            }else if(world.tick%12===0)actor.emissionHeat=Math.max(actor.emissionHeat,addEmissionHeat(0,850));
        }
    }

    // Keep salvage solids separate from the sight/steering grid. They are
    // small, destructible and absent after the clamps have been cut away.
    contact(position,velocity,radius,normal) {
        let damage=this.raid.director?.room?.contact(position,velocity,radius,normal)??0;
        for(const rim of this.raid.exits.rims)damage=Math.max(damage,rim.contact(position,velocity,radius,normal));
        for(const o of this.raid.sector.objects){
            if(o.kind==='bay' || o.kind==='decoy' || o.open && (o.kind==='pallet'||o.kind==='vault'))continue;
            const reach=HARDWARE_RADIUS[o.kind]+radius;
            if(Math.abs(o.position[0]-position.x)>reach)continue;
            normal.copy(position).sub(a.fromArray(o.position));
            const length=normal.lengthSq();
            if(length>=reach*reach)continue;
            if(length===0)normal.set(0,1,0);else normal.normalize();
            position.addScaledVector(normal,reach-Math.sqrt(length)+.04);
            const speed=-velocity.dot(normal);
            if(speed>0){
                velocity.addScaledVector(normal,speed*1.35);
                damage=Math.max(damage,Math.min(25,(speed-3)*1.25));
            }
        }
        return damage;
    }
}
