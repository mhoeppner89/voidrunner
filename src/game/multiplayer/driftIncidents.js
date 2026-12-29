import { Vector3 } from '../../../vendor/three.module.min.js';
import { dist2, STORM_RADIUS } from './driftRules.js';

const start=new Vector3(), finish=new Vector3();

// The caller is present even if a pilot reaches the freighter before the
// broadcast. The reserve transmitter never calls for a rescue already made.
export class DriftIncidents {
    constructor(director){
        this.d=director;
        this.raid=director.raid;
        this.index=0;
    }

    prepareRescue(){
        const {freighter:f}=this.raid.salvage;
        const {rescue}=this.d;
        switch(rescue){
        case 'mayday': f.items.push('cipher');break;
        case 'trap': f.items=['cells'];break;
        case 'deserted': f.items=[];this.d.pod.items.push('utility:thrusters-mk2');break;
        case 'outlaw': f.items=['cipher'];break;
        case 'medic': f.items=['cells','utility:recovery-shield'];break;
        case 'ferry': f.items=['circuits'];break;
        case 'overload': f.items=['core','core'];break;
        case 'courier': f.items=['circuits'];this.d.wreck.items.push('gun:ripper');break;
        }
    }

    distress(elapsed){
        const {rescue,trap}=this.d;
        const {freighter:f}=this.raid.salvage;
        if(f.open)return;
        if(rescue==='overload') {
            this.leak=elapsed+this.d.schedule[0].duration;
            this.warn(f.site,this.leak,true);
        }
        // A trained listener recognises a loop before the approach. Others
        // can notice a sentry in the wreckage or test it with a radar pulse.
        for(const [id,s] of this.raid.surveys){
            if(s.pilot.bot)continue;
            // A pilot may have restored the pod before the scheduled
            // call. The crew can hear its beacon, but can't pick it up yet.
            if(rescue==='ferry' && this.d.pod.open){
                if(id!==this.helper)this.d.report('standby',f.site,id);
                continue;
            }
            if(rescue==='deserted' && this.podPilot===id){
                this.d.report('matchPod',f.site,id);
                continue;
            }
            const decoded=s.pilot.sortie.intel.includes('band');
            const warning=rescue==='trap' && trap.node?.open ? 'disarmed':
                !decoded && (rescue==='trap'||rescue==='deserted')?'loop':rescue;
            this.d.report(warning,f.site,id);
        }
        this.raid.noise('distress',f.position,2700);
    }

    // A normal receiver hears the recording. A pilot can risk a pulse
    // to check the transmitter in person, even without the frequency file.
    decode(survey){
        const {rescue,trap}=this.d;
        const f=this.raid.salvage.freighter;
        if(f.open || survey.decoded || !survey.visible.has(f.id) ||
            !survey.reports?.some(r=>r.id==='loop'))return;
        if(rescue!=='deserted' && rescue!=='trap')return;
        survey.decoded=true;
        survey.reports=survey.reports.filter(r=>r.id!=='loop');
        this.d.report(rescue==='trap' && trap.node?.open?'disarmed':rescue,f.site,survey.id);
    }

    rescuePod(actor,survey){
        this.podPilot=actor.id;
        if(this.d.rescue==='ferry')this.transfer(actor,this.d.pod);
        else if(this.d.rescue==='deserted')this.d.report('saved',this.d.podSite,actor.id);
    }

    transfer(actor,last){
        const f=this.raid.salvage.freighter;
        if(this.delivered)return;
        if(!this.d.pod.open || !f.open){
            this.helper=actor.id;
            this.d.report(f.open?'findPod':'findShip',f.open?this.d.podSite:f.site,actor.id);
            return;
        }
        // Either order works. Another crew can help with the second half.
        // Release the doctor's cache where the final connection was made.
        this.delivered=true;
        // The releasing hardware spreads these with its other canisters.
        last.items.push('utility:recovery-shield','cipher');
        // Close the call for everyone who heard it. Only the pilot at the
        // final connection gets the crate location and the pickup prompt.
        for(const [id,s] of this.raid.surveys){
            if(s.pilot.bot || !s.pilot.alive)continue;
            const heard=s.reports?.some(r=>r.id==='ferry'||r.id==='standby');
            if(heard || id===actor.id || id===this.helper){
                s.reports=s.reports?.filter(r=>!['ferry','standby','findPod','findShip'].includes(r.id));
                this.d.report(id===actor.id?'transferred':'aboard',id===actor.id?last.site:f.site,id,id!==actor.id && id!==this.helper);
            }
        }
    }

    rescued(actor,survey){
        if(!survey)return;
        const {raid,d}=this;
        const f=raid.salvage.freighter;
        d.learn(survey,'band');
        switch(d.rescue){
        case 'trap':
            if(d.trap.node?.open) d.report('disarmed',f.site,actor.id);
            else {
                d.trap.arm();
                raid.noise('decoy',f.position,4200);
                d.local('ambush',f.site,f.position,1650);
            }
            break;
        case 'ferry':this.transfer(actor,f);break;
        case 'deserted':
            if(this.podPilot!==actor.id)d.report(d.pod.open?'emptyPod':'findPod',d.podSite,actor.id);
            break;
        case 'outlaw': {
            const [a,b]=raid.exits.slots.values();
            const slip=dist2(a.position,actor.position)<dist2(b.position,actor.position)?a:b;
            survey.remember(slip.id);
            d.report('cutout',slip.id,actor.id);
            break;
        }
        case 'medic':
            actor.repairUntil=Math.max(raid.world.tick,actor.repairUntil??0)+6*60;
            d.report('patched',f.site,actor.id);
            break;
        case 'overload':
            this.leak=undefined;
            if(raid.sector.warning?.leak)raid.sector.warning=undefined;
            if(raid.sector.activity?.leak)this.clearEffect();
            raid.world.rosterDirty=true;
            d.report('stable',f.site,actor.id);
            break;
        case 'courier':d.report(d.wreck.open?'tooLate':'locker',d.wreckSite,actor.id);break;
        case 'mayday':
            actor.shield=actor.maxShield;
            d.report('powered',f.site,actor.id);
            break;
        }
    }

    warn(site,at,leak=false){
        const {sector,world}=this.raid;
        sector.warning={site,leak,startsAt:900-at,radius:900,position:this.source(site,leak)};
        world.rosterDirty=true;
    }

    source(site,leak) {
        if(leak)return this.raid.salvage.freighter.position;
        // Put the burst in open space beside a real object. The blast and
        // all radiation rays start in the same place, outside solid panels.
        if(site==='carrier' && this.d.room)return this.d.room.point(-24,0,45);
        const {anchor,position}=this.d.sites.get(site);
        return anchor?.position??position;
    }

    effect(kind,site,duration,leak=false){
        const {world,sector}=this.raid;
        sector.activity={kind,site,position:kind==='radiation'?this.source(site,leak):this.d.sites.get(site).position,
            radius:kind==='storm'?STORM_RADIUS:900,endsAt:world.match.remainingSeconds-duration,leak};
        world.rosterDirty=true;
    }

    clearEffect(){
        this.raid.sector.activity=undefined;
        this.raid.world.rosterDirty=true;
    }

    relay(obj,actor){
        if(this.raid.sector.reactor && obj===this.raid.salvage.generator){
            this.raid.sector.reactor=undefined;
            this.d.report('salvaged',obj.site,actor.id);
        }
    }

    // Public opportunities remain usable even after a later warning takes
    // over the airwaves. A malfunction never cuts a live or final crossing.
    start(event,elapsed){
        const {kind,site,duration}=event;
        const {raid,d}=this,{world,sector}=raid;
        const gate=sector.gates.find(g=>g.id===site);
        switch(kind){
        case 'storm':case 'sweep':
            this.effect(kind,site,duration);
            break;
        case 'radiation':
            this.flash={site,at:elapsed+20,duration};
            this.warn(site,this.flash.at);
            d.report('flare',site);
            return;
        case 'failure':case 'surge':
            if(gate.closed || gate.cycle || gate.fault || gate.restart || gate.surge || !gate.closesAt && kind==='failure')return;
            gate[kind==='surge'?'surge':'fault']=true;
            world.rosterDirty=true;
            break;
        case 'reactor':{
            const gen=raid.salvage.generator;
            // A new recovery cycle, not a second copy of the old log.
            gen.before={open:gen.open,items:gen.items};
            gen.open=false;
            gen.active=true;
            gen.items=['core','utility:recovery-shield'];
            raid.refreshNearby(gen.position);
            sector.reactor={site,endsAt:world.match.remainingSeconds-duration};
            world.rosterDirty=true;
            raid.noise('reactor',gen.position,3000);
            break;
        }
        case 'battery':{
            if(d.batteries[0].node?.open){d.report('offline',site);return;}
            d.batteries[0].arm();
            break;
        }
        case 'backdoor':
            // One stolen channel key is sent to every working radio. The
            // opening itself still requires a cipher and a physical crossing.
            for(const s of raid.surveys.values())if(s.pilot.alive)s.remember(site);
            world.rosterDirty=true;
            break;
        }
        d.report(kind,site);
    }

    blast(site,seconds,leak=false){
        const p=this.source(site,leak);
        if(this.raid.sector.warning?.site===site)this.raid.sector.warning=undefined;
        this.effect('radiation',site,seconds,leak);
        this.d.report('radiation',site);
        this.raid.noise('breach',p,3500);
        this.raid.world.events.push({type:'rupture',position:p});
    }

    step(elapsed,actors){
        const {raid,d}=this,{world,sector}=raid;
        const event=d.schedule[this.index];
        if(event && elapsed>=event.at){
            if(this.index++===0)this.distress(elapsed);
            else this.start(event,elapsed);
        }
        if(d.scenario==='aftershock' && !d.door?.moving && !d.door?.open && elapsed>=65){
            if(!this.cracking){
                this.cracking=true;
                if(!sector.warning)this.warn('carrier',85);
                d.report('fracture','carrier');
            }
            if(elapsed>=85){
                this.blast('carrier',45);
                d.openDoor();
            }
        }
        if(this.cracking && d.door?.moving && sector.warning?.startsAt===815){
            sector.warning=undefined;
            world.rosterDirty=true;
        }
        if(this.leak && !this.lastWarning && elapsed>=this.leak-20){
            this.lastWarning=true;
            d.report('flare',raid.salvage.freighter.site);
        }
        if(this.leak && elapsed>=this.leak){
            this.leak=undefined;
            this.blast(raid.salvage.freighter.site,45,true);
        }
        if(this.flash && elapsed>=this.flash.at){
            this.blast(this.flash.site,this.flash.duration);
            this.flash=undefined;
        }
        if(sector.reactor && world.match.remainingSeconds<=sector.reactor.endsAt){
            const gen=raid.salvage.generator;
            gen.active=false;
            if(!gen.working)raid.salvage.restore(gen);
            sector.reactor=undefined;
            world.rosterDirty=true;
        }
        const effect=sector.activity;
        if(!effect)return;
        if(world.match.remainingSeconds<=effect.endsAt){
            this.clearEffect();
        }else if(effect.kind==='radiation' && world.tick%60===0){
            start.fromArray(effect.position);
            for(const actor of actors){
                if(actor.hull<=0 || dist2(actor.position,effect.position)>effect.radius**2)continue;
                if(!world.session.lineBlocked(start,finish.fromArray(actor.position)))
                    world.fieldHit(actor,9,'radiation',effect.position);
            }
        }
    }
}
