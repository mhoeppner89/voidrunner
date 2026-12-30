import {Vector3} from '../../../vendor/three.module.min.js';
import {seededRandom} from '../random.js';
import {addEmissionHeat} from '../sensors.js';
import {driftGearDrops} from './driftHangar.js';
import {HOLD,STORM_GAIN,inStorm,dist2,replaceable} from './driftRules.js';
import {DriftExits,setGates} from './driftExits.js';
import {DriftSalvage} from './driftSalvage.js';
import {DriftSurvey,sweepReturns} from './driftSurvey.js';
import {DriftDirector} from './driftDirector.js';
import {DriftTraffic} from './driftTraffic.js';

const eye=new Vector3(),point=new Vector3();

export class Drift {
    constructor(world,layout) {
        this.world=world;
        this.layout=layout;
        this.serial=0;
        this.surveys=new Map();
        this.traffic=new Map();
        this.decoys=[];
        this.exits=new DriftExits(this);
        this.seats=new Map();
        let rival=0, guard=4;
        for(const pilot of world.match.players.values()) {
            this.seats.set(pilot.id,pilot.team==='talons'?guard++:rival++);
        }
    }

    startFor(actor){return this.layout.starts[this.seats.get(actor.id)];}

    stage(){
        const {match,center,limit}=this.world;
        const {layout}=this;
        if(!layout)return false;
        const random=seededRandom((match.driftSeed??match.seed)+':'+match.round+':recovery');
        this.chart={center:center.toArray(),limit,sites:layout.sites.map(({id,position,access})=>({id,position,access:match.settings.driftPractice?undefined:access})),
            routes:layout.routes.map(({from,to,covered,points})=>({from,to,covered,points:points.map(p=>p.map(Math.round))}))};
        this.sector=match.sector={gates:setGates(layout,random),loot:[],objects:[]};
        this.exits.stage(layout.slips);
        this.salvage=new DriftSalvage(this,random);
        for(const p of match.connectedPlayers()){
            if(p.sortie)this.surveys.set(p.id,new DriftSurvey(this,p.actor));
        }
        if(!match.settings.driftPractice){
            this.director=new DriftDirector(this);
            this.director.stage();
        }
        for(const p of match.connectedPlayers()){
            if(p.bot)this.traffic.set(p.id,new DriftTraffic(this,p.actor,this.seats.get(p.id)));
        }
        return true;
    }

    view(id){return this.surveys.get(id)?.view();}

    notify(audience,action,data) {
        this.world.events.push({type:'drift',audience,action,...data});
    }

    // The host transmits bearings, never the source ship's position. A
    // nearby patrol investigates the last disturbance, not a live waypoint.
    noise(kind,position,range,source,gate) {
        const {tick,match}=this.world;
        for(const pilot of match.players.values()){
            const actor=pilot.actor;
            if(!actor || actor.id===source || !pilot.alive || dist2(actor.position,position)>range*range)continue;
            if(kind==='shot' && actor.receiver.tracks.has(source))continue;
            const traffic=this.traffic.get(actor.id);
            traffic?.overhear?.(kind,position,gate);
            if(traffic && !traffic.raider){
                if(source && match.players.get(source)?.team===actor.team)continue;
                const gateReport=kind==='call'||kind==='approach';
                traffic.investigate(position,gateReport?52:32,gateReport||kind==='decoy'?3:2);
            }
            const survey=this.surveys.get(actor.id);
            if(survey){
                if(kind==='call')survey.heard.add(gate);
                if(!pilot.bot)survey.listen(actor,kind,position,gate);
            }
        }
    }

    shot(actor){
        if(!actor)return;
        // A ceasefire is a promise, never a damage exemption.
        if(actor.hailedUntil>this.world.tick){
            for(const npc of this.traffic.values())if(npc.truce===actor.id)npc.truce=undefined;
            actor.hailedUntil=0;
        }
        if(this.world.tick<(actor.nextReport??0))return;
        actor.nextReport=this.world.tick+480;
        this.noise('shot',actor.position,1650,actor.id);
    }

    heard(event,id){
        if(event.type==='drift')return !event.audience || event.audience===id;
        // A gun can be pointed anywhere while a pilot is selected. Only
        // guided rounds and confirmed impacts give that pilot a private cue.
        if(event.ownerId===id || event.targetId===id && (event.type!=='shot'||event.kind==='missile'))return true;
        const actor=this.world.match.players.get(id)?.actor;
        if(!actor || !event.position)return false;
        return dist2(actor.position,event.position)<=950**2 &&
            !this.world.session.lineBlocked(eye.fromArray(actor.position),point.fromArray(event.position));
    }

    refreshNearby(position){
        for(const survey of this.surveys.values()){
            const a=survey.pilot?.actor;
            if(a && dist2(a.position,position)<2500**2)survey.next=0;
        }
    }

    radarFactor(actor){
        const activity=this.sector?.activity;
        return (actor.arrayUntil>this.world.tick?1.6:1)*(inStorm(actor.position,activity) ? STORM_GAIN : 1);
    }

    pulse(actor){this.surveys.get(actor.id)?.scan(actor,true);this.director?.pulse(actor);}
    returns(actor,actors,rx){sweepReturns(this,actor,actors,rx);}
    contact(...args){return this.salvage?.contact(...args)??0;}
    goal(actor,out,enemy,command){
        const brain=this.traffic.get(actor.id);
        if(!brain)return;
        brain.sweep(actor,command);
        return brain.goal(actor,out,enemy);
    }

    drop(item,position,site){
        const crate={id:'s'+(++this.serial),item,position:[...position],site};
        this.sector.loot.push(crate);
        this.refreshNearby(position);
        return crate;
    }

    destroyed(pilot,actor){
        const cargo=[...pilot.sortie?.cargo??[],...driftGearDrops(actor)];
        if(pilot.team==='talons')cargo.push('cipher');
        if(actor.consignment)cargo.push(actor.consignment);
        // Keep the wreck's recoverable items within one scoop, but separate
        // their lights. In a narrow bay try the clear side of the hull.
        const center=eye.fromArray(actor.position);
        for(let i=0;i<cargo.length;i++){
            point.copy(center);
            if(cargo.length>1){
                const angle=2*Math.PI*i/cargo.length;
                for(let attempt=0;attempt<4;attempt++){
                    const d=23-attempt*5, a=angle+attempt*Math.PI*.5;
                    point.set(Math.cos(a)*d,(i%2?.4:-.4)*d,Math.sin(a)*d).add(center);
                    if(!this.world.session.lineBlocked(center,point))break;
                    point.copy(center);
                }
            }
            this.drop(cargo[i],point.toArray());
        }
        this.world.rosterDirty=true;
        this.world.match.checkEvacuation();
    }

    depart(id){
        const p=this.world.match.players.get(id);
        if(!this.sector || !p?.alive || !p.sortie)return;
        p.sortie.outcome='lost';
        const actor=p.actor;
        p.alive=false;
        p.actor=null;
        this.destroyed(p,actor);
    }

    activate(id,target,verb){
        const {match,tick}=this.world;
        const pilot=match.players.get(id);
        // A snapshot at deployUntilTick already shows zero. Accept a switch
        // press on that frame, just like MatchWorld.receiveInput.
        if(match.phase!=='playing'|| !pilot?.actor || !pilot.sortie || pilot.actor.deployUntilTick>tick || !pilot.alive)return;
        if(verb==='tool')return this.useTool(pilot,target);
        if(verb==='hail')return this.hail(pilot,target);
        if(verb==='drop'){
            const index=pilot.sortie.cargo.indexOf(target);
            if(index<0)return;
            const crate=this.drop(pilot.sortie.cargo.splice(index,1)[0],pilot.actor.position);
            // Do not immediately reclaim a jettisoned canister. Another
            // pilot may take it straight away, including a crewmate.
            (pilot.actor.released??=new Set()).add(crate.id);
            this.notify(id,'drop',{item:target});
            this.world.rosterDirty=true;
            return;
        }
        const obj=this.sector.objects.find(o=>o.id===target);
        if(obj)return this.salvage.command(pilot,obj,verb);
        this.exits.command(pilot,target,verb);
    }

    hail(pilot,site) {
        const {actor,id,team}=pilot;
        const {tick}=this.world;
        const sender=this.surveys.get(id);
        const crew=team==='crew';
        if(!sender || tick<sender.hailAt || actor.raidHandshake)return;
        if(crew && !this.chart.sites.some(s=>s.id===site) &&
            !this.sector.gates.some(g=>g.id===site && !g.closed))return;
        if(!crew && site)return;
        actor.dark=false;
        sender.hailAt=tick+20*60;
        sender.dirty=true;
        this.notify(id,'hail');
        this.noise('hail',actor.position,2200,id);
        for(const [otherId,receiver] of this.surveys){
            const other=receiver.pilot;
            if(otherId===id || !other.actor || !other.alive)continue;
            if(crew){
                // Only public sites may be shared. A rendezvous never copies
                // private cargo, the sender's live target or an exit key.
                if(other.team!==team)continue;
                receiver.hail={name:pilot.name,site,until:tick+90*60};
                receiver.dirty=true;
                this.notify(otherId,'rally',{from:id,site});
                continue;
            }
            if(dist2(actor.position,other.actor.position)>2200**2)continue;
            if(!other.bot){
                receiver.hail={name:pilot.name,until:tick+30*60};
                receiver.dirty=true;
                this.notify(otherId,'friendly',{from:id});
            }else{
                const npc=this.traffic.get(otherId);
                if(npc?.temper?.id==='greedy' || other.actor.combatThreatUntil>tick/60)continue;
                npc.truce=id;
                npc.truceUntil=actor.hailedUntil=tick+30*60;
                sender.hail={name:other.name,answer:true,until:npc.truceUntil};
                this.notify(id,'answer',{from:otherId});
            }
        }
    }

    useTool({actor,sortie},tool){
        if(!tool || sortie.tool!==tool || sortie.toolUsed)return;
        const {tick}=this.world;
        if(tool==='array'){
            const survey=this.surveys.get(actor.id);
            survey.echoUntil=actor.arrayUntil=tick+20*60;
            survey.next=0;
        }else if(tool==='repair'){
            if(actor.hull>=actor.maxHull)return;
            actor.repairUntil=Math.max(tick,actor.repairUntil??0)+360;
            actor.emissionHeat=addEmissionHeat(actor.emissionHeat,850);
            this.noise('cut',actor.position,1400,actor.id);
        }else if(tool==='decoy'){
            const decoy={id:'lure'+(++this.serial),owner:actor.id,position:[...actor.position],kind:'decoy',expires:tick+1200};
            this.decoys.push(decoy);
            this.sector.objects.push(decoy);
            this.noise('decoy',actor.position,2400,actor.id);
        }else return;
        sortie.toolUsed=true;
        this.notify(actor.id,tool);
        this.world.rosterDirty=true;
    }

    collect(actor,sortie){
        const {loot}=this.sector;
        const {cargo}=sortie;
        for(let i=0;i<loot.length;i++){
            const l=loot[i];
            const distance=dist2(l.position,actor.position);
            if(actor.released?.has(l.id)){
                if(distance>80**2)actor.released.delete(l.id);
                else continue;
            }
            if(distance>50**2 || l.inside && !this.director?.door?.open || this.world.session.lineBlocked(eye.fromArray(actor.position),point.fromArray(l.position)))continue;
            if(cargo.length>=HOLD){
                const index=replaceable(cargo,l.item);
                if(index<0)continue;
                this.drop(cargo.splice(index,1)[0],l.position);
            }
            cargo.push(l.item);
            loot.splice(i,1);
            this.director?.collected(l,actor);
            for(const p of this.world.match.players.values())p.actor?.released?.delete(l.id);
            this.refreshNearby(l.position);
            this.notify(actor.id,'take',{item:l.item});
            this.world.rosterDirty=true;
            return;
        }
    }

    step(actors){
        const {world,sector}=this;
        this.exits.step();
        this.salvage.step();
        this.director?.step(actors);
        for(let i=this.decoys.length-1;i>=0;i--){
            const d=this.decoys[i];
            if(world.tick>=d.expires){
                sector.objects.splice(sector.objects.indexOf(d),1);
                this.decoys.splice(i,1);
                this.refreshNearby(d.position);
            }
        }
        for(const actor of actors){
            const p=world.match.players.get(actor.id);
            if(!p?.sortie || p.actor!==actor)continue;
            if(actor.repairUntil>=world.tick)actor.hull=Math.min(actor.maxHull,actor.hull+actor.maxHull/1200);
            this.collect(actor,p.sortie);
            this.exits.fly(actor,p);
            if(p.actor)this.surveys.get(actor.id).scan(actor);
        }
    }
}
