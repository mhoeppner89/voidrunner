import {Vector3} from '../../../vendor/three.module.min.js';
import { BAY_SECONDS, HOLD, STORM_GAIN, inStorm, dist2, replaceable } from './driftRules.js';
import { encounterPlan } from './driftEncounterPlan.js';
import { DriftDefense } from './driftDefense.js';
import { BAY_ID, DriftBay } from './driftBay.js';
import { DriftIncidents } from './driftIncidents.js';
import { DriftWake } from './driftWake.js';

const eye=new Vector3(),end=new Vector3();
const HATCHES={blast:'carrier',twins:'carrier',logbook:'carrier',resonance:'carrier',override:'carrier'};

// The host owns the sealed cargo, history and event clock. A client gets
// intercepted calls, observed surfaces and its own pilot's recovered notes.
export class DriftDirector {
    constructor(raid){
        Object.assign(this,encounterPlan(raid));
        this.raid=raid;
        this.sites=new Map(raid.layout.sites.map(s=>[s.id,s]));
        this.batteries=[];
        this.relays=new Set();
        this.shifts=new DriftIncidents(this);
        this.wakes=new DriftWake(raid);
    }

    stage(){
        const {raid,scenario,focus,other}=this;
        const {sector,layout,world,salvage}=raid;
        // Don't put new hardware into a guessed free position. The anchor
        // belongs to the validated scene and is distinct from its sockets.
        const object=(kind,id,items=[])=>{
            const {anchor}=this.sites.get(id);
            if(!anchor)return;
            const o={kind,id:kind+'-'+id,site:id,items,position:anchor.position,
                axis:[...anchor.normal],strength:3,revision:0};
            sector.objects.push(o);
            return o;
        };
        this.pod=object('pod',this.podSite,['cells']);
        this.wreck=object('wreckage',this.wreckSite,['circuits']);
        const gun=object('sentry',this.sentrySite,['core']);
        this.batteries.push(new DriftDefense(this,gun));
        if(scenario==='ghost')this.batteries.push(new DriftDefense(this,object('sentry',other,['cipher'])));
        if(this.rescue==='trap'){
            const decoy=object('sentry',salvage.freighter.site,['cipher']);
            this.trap=new DriftDefense(this,decoy);
            this.batteries.push(this.trap);
        }

        // Crews may have worked a wreck before the pilot gets there. Reserve
        // a real job even in each depleted pocket, not a free starting crate.
        const [cut,worked,supply,rich]=this.pockets;
        for(const [id,item] of [[cut,null],[worked,null],[supply,'cells'],[rich,'circuits']]){
            const i=sector.loot.findIndex(l=>l.site===id);
            if(item)sector.loot[i].item=item;
            else sector.loot.splice(i,1);
        }
        const pallet=site=>sector.objects.find(o=>o.kind==='pallet' && o.site===site);
        pallet(cut).items=['circuits','cells'];
        pallet(worked).items=['core'];
        const breached=this.major.find(id=>id!==salvage.blackBoxSite && id!==focus && (this.breach!=='override'||id!=='carrier'));
        const spent=sector.objects.find(o=>o.kind==='vault' && o.site===breached);
        spent.open=true;
        spent.items=[];
        // A tow docket identifies one previous claim and one bonded shipment.
        // Which other crew gets there first, and the recorder's whereabouts,
        // aren't in the paperwork. Neither cruiser is a guaranteed payday.
        sector.loot.find(l=>l.site===breached).item='cells';
        for(const site of ['west','east']){
            const clamps=pallet(site);
            if(site===breached){clamps.open=true;clamps.items=[];}
            else clamps.items=[site===focus?'core':'cells'];
        }
        const bonded=this.major.find(id=>id!==breached && id!==salvage.blackBoxSite);
        sector.objects.find(o=>o.kind==='vault' && o.site===bonded).items.push('bullion');
        this.docket={bonded,breached};
        const bonus=sector.objects.find(o=>o.kind==='vault' && o.site===focus);
        if(scenario==='massacre'){
            if(this.wreck)this.wreck.items=['core','cipher'];
            const l=sector.loot.find(l=>l.site===focus);
            l.item='utility:recovery-shield';
        }else if(scenario==='rush'){
            bonus.items.push('gun:ripper','cipher');
            sector.loot.find(l=>l.site===focus).item='core';
        }else if(scenario==='blackout'){
            this.shifts.effect('storm',focus,78);
        }else if(scenario==='blockade'){
            sector.gates.find(g=>g.id===this.gateId).fault=true;
        }else if(scenario==='exchange'){
            const dealer=world.match.players.get('bot:quill')?.actor;
            if(dealer)dealer.consignment='prototype';
        }
        if(['ghost','silent'].includes(scenario))this.batteries[0].arm();
        this.shifts.prepareRescue();

        const frame=layout.compartment;
        if(frame){
            this.room=world.session.driftBay=new DriftBay(frame);
            this.door={id:BAY_ID,kind:'bay',site:'carrier',position:frame.position,axis:frame.normal,side:frame.side};
            sector.objects.push(this.door);
            // The array is inside from the start. The wall masks it from
            // sensors, beams and collection until there is an actual gap.
            this.receiver=this.room.point(-24,0,10);
            this.stowage=this.room.point(-24,0,-44);
            this.prize=raid.drop('prototype',this.stowage,'carrier');
            this.prize.inside=true;
        }
        this.breachSite=HATCHES[this.breach]??(this.breach==='voice'?this.podSite:
            this.breach==='interlock'?this.sentrySite:this.wreckSite);
        this.breachNote={id:this.breach,site:this.breachSite};
        for(const survey of raid.surveys.values()){
            if(survey.pilot.bot)continue;
            survey.opening=this.opening;
            if(survey.pilot.sortie.intel.includes('lock'))this.revealDoor(survey);
        }
    }

    // The verified approach is part of the seeded field. Only transmit the
    // fact this receiver has identified it, not the whole route on every scan.
    mark(survey,object,observed=false) {
        if(!survey || !object || survey.pilot.bot)return;
        const id=object.kind==='bay'?'bay':'fix-'+object.site;
        const fixes=survey.fixes??=[];
        let fix=fixes.find(f=>f.id===id);
        if(!fix){
            fix={id,kind:object.kind,site:object.site};
            fixes.push(fix);
            survey.dirty=true;
        }
        // Radio can give a bearing. Only a clear view or direct interaction
        // reveals whether somebody else has already finished the work.
        if(observed && object.kind!=='bay' && object.open && !fix.spent){
            fix.spent=true;
            survey.dirty=true;
        }
        return id;
    }

    // Only the most recent traffic is radioed. The current bay task and
    // opening are separate durable entries until the sortie ends.
    report(id,site,to,quiet=false){
        const {raid}=this;
        const line={id,site,at:Math.floor(900-raid.world.match.remainingSeconds)};
        for(const [key,s] of raid.surveys){
            if(to!=null && key!==to || !s.pilot.alive || s.pilot.bot)continue;
            // A decoded report may contain a private bearing. A distress
            // call alone does not give away an ambush or an escape pod.
            const object=id==='findPod'||id==='launchTrace'?this.pod:id==='locker'?this.wreck:
                id==='battery'?this.batteries[0].node:
                id==='trap'||id==='ambush'?this.trap?.node:undefined;
            if(object)this.mark(s,object);
            s.reports=[line,...(s.reports??[]).filter(r=>r.id!==id)].slice(0,4);
            s.dirty=true;
            if(!quiet)raid.notify(key,'dispatch',{kind:id,site});
        }
    }

    local(id,site,position,range){
        for(const [key,s] of this.raid.surveys){
            if(!s.pilot.bot && s.pilot.actor && dist2(s.pilot.actor.position,position)<range**2)this.report(id,site,key);
        }
    }

    learn(survey,key){
        if(!survey||survey.pilot.bot||survey.pilot.sortie.intel.includes(key))return;
        survey.remember(key);
        this.raid.world.rosterDirty=true;
    }

    observeBay(survey){
        if(survey.pilot.bot)return;
        this.mark(survey,this.door);
        this.learn(survey,'lock');
        if(!survey.job)this.revealDoor(survey);
        if(this.door.open && !this.prize && survey.job?.id!=='cleared' &&
            !this.raid.world.session.lineBlocked(eye.fromArray(survey.pilot.actor.position),end.fromArray(this.stowage))){
            survey.job={id:'cleared',site:'carrier'};
            survey.dirty=true;
        }
    }

    revealDoor(survey){
        if(!this.door || survey.pilot.bot)return;
        if(survey.job?.id==='cleared')return;
        const id=this.door.open||this.door.moving?'door':this.breach;
        if(id==='twins' && this.relays.size===1){
            survey.job={id:'second',site:this.relays.has('carrier')?'battleship':'carrier'};
            survey.dirty=true;
            return;
        }
        const object=id==='voice'?this.pod:id==='wreckkey'?this.wreck:id==='interlock'?this.batteries[0].node:
            id==='resonance'||id==='door'?this.door:undefined;
        survey.job=object?{id,site:object.site,fix:this.mark(survey,object)}:this.breachNote;
        survey.dirty=true;
    }

    sensorFactor(actor){
        return inStorm(actor.position,this.raid.sector.activity)?STORM_GAIN:1;
    }

    // A gate repair, pulse or salvage job is verified by its owning system
    // before it reaches these transitions. No client picks a branch.
    pulse(actor){
        const survey=this.raid.surveys.get(actor.id);
        if(survey && !survey.pilot.bot)this.shifts.decode(survey);
        if(this.breach!=='resonance'||!this.door || dist2(actor.position,this.door.position)>600**2)return;
        // The antenna is just outside the plate. A pulse from the other
        // side has to travel through solid armour and must not release it.
        if(!this.raid.world.session.lineBlocked(eye.fromArray(actor.position),end.fromArray(this.receiver)))this.openDoor();
    }

    // Close only leads this receiver can account for. A pilot across the
    // map must not learn about someone else's pickup through a disappearing pin.
    inspected(survey,obj){
        if(!survey||survey.pilot.bot)return;
        if(obj.kind==='pod'||obj.kind==='sentry'||obj.kind==='wreckage')this.mark(survey,obj,true);
        if(!obj.open)return;
        if(obj.kind==='vault' && survey.docket?.bonded===obj.site && !survey.docket.opened){
            survey.docket={...survey.docket,opened:true};
            survey.dirty=true;
        }
        if(obj.kind==='freighter' && !survey.answered){
            survey.answered=true;
            survey.dirty=true;
        }
    }

    released(obj,actor,verb){
        const {kind,site}=obj;
        const survey=this.raid.surveys.get(actor.id);
        this.inspected(survey,obj);
        if(kind==='relay'){
            this.relays.add(site);
            if(survey)this.revealDoor(survey);
            if(this.breach==='twins' && this.relays.size===2 || this.breach==='blast' && site==='carrier')this.openDoor();
            else if(this.breach==='twins' && !this.door?.open && !this.door?.moving){
                // A pilot who is already following this lock can see that
                // another crew has done half the job. Keep it private otherwise.
                for(const other of this.raid.surveys.values())if(other.job?.id==='twins')this.revealDoor(other);
                this.report('second',site==='carrier'?'battleship':'carrier',actor.id);
            }
            this.shifts.relay(obj,actor);
        }
        if(kind==='pod'){
            this.learn(survey,'band');
            if(this.breach==='voice')this.openDoor();
            if(survey)this.shifts.rescuePod(actor,survey);
        }
        if(kind==='sentry'){
            if(verb!=='breach')this.learn(survey,'iff');
            if(site===this.sentrySite && this.breach==='interlock')this.openDoor();
            this.local('offline',site,obj.position,1100);
        }
        if(kind==='wreckage'){
            if(this.scenario==='massacre' && !survey?.fixes?.some(f=>f.kind==='pod')){
                this.report('launchTrace',this.podSite,actor.id);
            }
            if(this.breach==='wreckkey')this.openDoor();
            if(survey)this.revealDoor(survey);
        }
        if(kind==='tug'&&this.breach==='logbook')this.openDoor();
        if(kind==='vault' && site==='carrier' && this.breach==='override')this.openDoor();
        if(kind==='freighter')this.shifts.rescued(actor,survey);
    }

    openDoor(){
        const o=this.door;
        if(!o || o.open || o.moving)return;
        o.moving=true;
        o.until=this.raid.world.tick+60*BAY_SECONDS;
        this.raid.refreshNearby(o.position);
        this.raid.noise('breach',o.position,2300);
        for(const s of this.raid.surveys.values())this.revealDoor(s);
        this.report('door','carrier');
    }

    collected(crate,actor){
        this.wakes.pickup(crate,actor);
        if(crate!==this.prize)return;
        this.prize=undefined;
        const s=this.raid.surveys.get(actor.id);
        this.learn(s,'lock');
        if(s){
            s.job={id:'cleared',site:'carrier',recovered:true};
            s.dirty=true;
        }
        // Other pilots must see the empty compartment to know it was looted.
    }

    handoff({from,to,site,position}){
        const {raid}=this;
        const source=raid.world.match.players.get(from)?.actor;
        const buyer=raid.world.match.players.get(to);
        if(this.scenario!=='exchange'||!source?.consignment||!buyer?.actor||!buyer.alive)return false;
        const item=source.consignment;
        const cargo=buyer.sortie?.cargo;
        if(cargo){
            if(cargo.length>=HOLD){
                const i=replaceable(cargo,item);
                if(i<0)return false;
                raid.drop(cargo.splice(i,1)[0],position);
            }
            cargo.push(item);
        }else buyer.actor.consignment=item;
        source.consignment=undefined;
        raid.world.rosterDirty=true;
        this.local('sold',site,position,2400);
        return true;
    }

    betray(site){
        const point=this.sites.get(site)?.position;
        if(point)this.local('betrayed',site,point,2100);
    }

    step(actors){
        const {world}=this.raid;
        const tick=world.tick;
        if(this.door?.moving){
            this.room.move(this.door,tick);
            if(tick>=this.door.until){
                this.door.open=true;
                this.door.moving=this.door.until=undefined;
                this.raid.refreshNearby(this.door.position);
            }
        }
        if(tick%12!==0)return;
        const elapsed=900-world.match.remainingSeconds;
        if(!this.announced && elapsed>=3){
            this.announced=true;
            for(const survey of this.raid.surveys.values())if(!survey.pilot.bot)
                this.raid.notify(survey.id,'dispatch',{kind:this.opening.id,site:this.opening.site});
        }
        this.wakes.step();
        this.shifts.step(elapsed,actors);
        for(const b of this.batteries)b.step(actors);
    }
}
