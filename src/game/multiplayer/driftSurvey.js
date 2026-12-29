import {Vector3} from '../../../vendor/three.module.min.js';
import {BEARING_RANGE, WORK_RANGE, LOOT_RANGE, PULSE_RANGE, SWEEP_RANGE, GATE_PICKUP_RANGE, TUG_BASELINE, baseline, dist2} from './driftRules.js';

const eye=new Vector3(),point=new Vector3();
const rounded=(p,step)=>p.map(v=>Math.round(v/step)*step);

// Capture a direction at the instant of reception. Never keep a reference to
// a moving emitter or send its range along with the bearing.
export function bearing(from,to) {
    return point.fromArray(to).sub(eye.fromArray(from)).normalize().toArray().map(n=>Math.round(n*100)/100);
}

export class DriftSurvey {
    constructor(raid,actor) {
        this.raid=raid;
        this.id=actor.id;
        this.visible=new Set();
        this.heard=new Set();
        this.known=new Set();
        this.dirty=true;
        this.next=0;
        this.loot=[];
        this.objects=[];
        this.nextChime=this.hailAt=0;
    }
    get pilot(){return this.raid.world.match.players.get(this.id);}

    // Sector routes and public landmarks go out once in the fitting. A survey
    // contains only what this receiver can see, or has personally recorded.
    view() {
        this.dirty=false;
        const {sector,world,exits}=this.raid;
        const {actor,sortie}=this.pilot;
        if(!actor || !sortie || sortie.outcome)return;
        const gates=sector.gates.map(g=>({id:g.id,position:g.position,axis:g.axis,closesAt:g.closesAt,closed:g.closed,
            fault:g.fault,surge:g.surge,restart:g.restart && {until:g.restart.until,mine:g.restart.by===this.id},
            cycle:this.heard.has(g.id)?g.cycle:undefined}));
        for (const slip of exits.slots.values()) {
            if(!sortie.intel.includes(slip.id))continue;
            gates.push({id:slip.id,position:slip.position,axis:slip.axis,lanes:slip.lanes,
                cycle:slip.owner===actor.id?slip.cycle:undefined,busy:this.visible.has(slip.id)&&!!slip.owner&&slip.owner!==actor.id});
        }
        const objects=this.objects.map(o=>({id:o.id,kind:o.kind,position:o.position,axis:o.axis,site:o.site,
            side:o.side,moving:o.moving,open:o.open,working:o.working===this.id?this.id:o.working?'busy':undefined,
            until:o.until,active:o.active,damaged:o.damaged,expires:o.expires,contact:this.visible.has(o.id)}));
        return {gates,objects,loot:this.loot,signal:this.signal,story:this.story,activity:sector.activity,
            hail:this.hail?.until>world.tick?this.hail:undefined,hailAt:this.hailAt||undefined,
            reports:this.reports,opening:this.opening,job:this.job,docket:this.docket,answered:this.answered,
            sentryUntil:this.sentryUntil,sheltered:this.sheltered,wake:this.wake,
            fixes:this.fixes,reactor:sector.reactor,warning:sector.warning,
            arrayUntil:actor.arrayUntil>world.tick?actor.arrayUntil:undefined,
            alerts:this.alerts,repairUntil:actor.repairUntil>world.tick?actor.repairUntil:undefined,
            intel:sortie.intel,final:!!exits.lastCall};
    }

    remember(id) {
        const {sortie}=this.pilot;
        if (sortie.intel.includes(id))return;
        sortie.intel.push(id);
        this.dirty=true;
        this.raid.notify(this.id,'chart',{site:id});
    }

    listen(actor,kind,position,gate) {
        const {tick}=this.raid.world;
        const direction=bearing(actor.position,position);
        // Keep only the most recent report of a given kind. A gun burst
        // shouldn't occupy the entire display with stale duplicates.
        this.alerts=(this.alerts??[]).filter(a=>a.kind!==kind && a.until>tick).slice(-1);
        this.alerts.push({kind,direction,origin:rounded(actor.position,20),until:tick+8*60,gate});
        this.dirty=true;
        if(tick>this.nextChime){
            this.raid.notify(actor.id,'heard',{kind,gate,direction});
            this.nextChime=tick+240;
        }
    }

    recorder(actor) {
        const {tug}=this.raid.salvage;
        if(this.story?.phase==='resolved')return;
        this.story={phase:'signal',record:this.raid.salvage.record,origin:[...actor.position],direction:bearing(actor.position,tug.position)};
        this.raid.notify(actor.id,'log',{record:this.story.record});
        this.dirty=true;
    }

    locate(actor,pulse) {
        const {story}=this;
        if(story?.phase!=='signal')return;
        const {tug}=this.raid.salvage;
        if(baseline(actor.position,story)<TUG_BASELINE && !this.visible.has(tug.id) && !(pulse && dist2(tug.position,actor.position)<PULSE_RANGE**2))return;
        this.story={phase:'fix',record:story.record,position:rounded(tug.position,180)};
        this.raid.notify(actor.id,'fix');
        this.dirty=true;
    }

    scan(actor,pulse=false) {
        const {world,sector,exits,layout}=this.raid;
        const {tick}=world;
        if(!pulse && tick<this.next)return;
        this.next=tick+12;
        const from=actor.position;
        const clear=(p,id)=>!world.session.lineBlocked(eye.fromArray(from),point.fromArray(p),id);
        // Only the threatened receiver needs the break cue. Check the
        // live lock, not the age of an old warning, when it reaches cover.
        if(this.raid.director && !this.pilot.bot){
            let sentryUntil;
            for(const b of this.raid.director.batteries)if(b.id===this.id)
                sentryUntil=Math.max(sentryUntil??0,b.fireAt);
            const hazard=sector.activity;
            const sheltered=hazard?.kind==='radiation' && dist2(from,hazard.position)<=hazard.radius**2 &&
                world.session.lineBlocked(eye.fromArray(hazard.position),point.fromArray(from)) || undefined;
            if(this.sentryUntil!==sentryUntil || this.sheltered!==sheltered)this.dirty=true;
            this.sentryUntil=sentryUntil;
            this.sheltered=sheltered;
        }
        if (pulse) this.echoUntil=Math.max(this.echoUntil??0,tick+4*60);
        const reach=(this.echoUntil>tick?PULSE_RANGE:LOOT_RANGE)*(this.raid.director?.sensorFactor(actor)??1);
        const visible=this.visible;
        visible.clear();
        let fingerprint='', close, nearest=BEARING_RANGE**2;
        for(const site of layout.sites){
            if(dist2(from,site.position)>=480**2)continue;
            this.remember(site.id);
            if(!this.docket && this.raid.director?.docket && !this.pilot.bot){
                this.docket=this.raid.director.docket;
                this.raid.notify(actor.id,'dispatch',{kind:'docket',site:this.docket.bonded});
                this.dirty=true;
            }
        }
        for(const gate of sector.gates){
            // The public receivers pick up hot drives. The report names
            // the gate and nothing else. A cold drift behind cover passes
            // unheard, and a quiet cipher exit has no reporting hardware.
            if(!gate.closed && !gate.cycle && tick>=(this.alertAt??0) && (actor.driveHeat>=120 || !actor.dark || actor.emissionHeat>=300)
                && dist2(from,gate.position)<GATE_PICKUP_RANGE**2 && clear(gate.position)){
                this.alertAt=tick+60*45;
                this.raid.notify(actor.id,'exposed',{gate:gate.id});
                this.raid.noise('approach',gate.position,4000,actor.id,gate.id);
            }
            const heard=this.heard.has(gate.id);
            if(!gate.cycle && heard){this.heard.delete(gate.id);this.dirty=true;}
            if(gate.cycle && !heard && dist2(from,gate.position)<4000**2){
                this.heard.add(gate.id);this.dirty=true;
            }
        }
        this.loot.length=0;
        this.objects.length=0;
        for(const slip of exits.slots.values()){
            const d=dist2(slip.position,from);
            if(d<=reach*reach && clear(slip.position)){
                this.remember(slip.id);
                visible.add(slip.id);
                fingerprint+=slip.id+(slip.owner?'!':'.');
            }
            else if(!this.pilot.sortie.intel.includes(slip.id)){
                if(d<nearest){nearest=d;close=slip;}
                // A dark ring is still solid. Show its metal before the
                // receiver can identify it. No marker, access or route yet.
                if(!this.pilot.bot && d<2400**2){
                    if(!this.known.has(slip.id) && d<2000**2 && clear(slip.position))this.known.add(slip.id);
                    if(this.known.has(slip.id)){
                        this.objects.push(slip.silhouette??={id:slip.id,kind:'slip',position:slip.position,axis:slip.axis});
                        fingerprint+=slip.id+'?';
                    }
                }
            }
        }
        for(const list of [sector.loot,sector.objects])for(const o of list){
            if(o.inside && !this.raid.director?.door?.open)continue;
            const d=dist2(o.position,from);
            // Salvage transmitters are near-field signals. A bearing can
            // escape a split hull. Exact contacts need a clear line of sight.
            const detected=d<=reach*reach && clear(o.position,o.id);
            if(detected){
                visible.add(o.id);
                // Public logs are passive. Only a clear, close approach can
                // copy one, even when another pilot opened the hardware.
                if (o.open && !this.pilot.bot && d <= WORK_RANGE**2 &&
                    ((o.kind === 'relay' && !this.story) || (o.kind === 'tug' && this.story?.phase !== 'resolved')))
                    this.raid.salvage.read(o,actor,this);
                if(o.site)this.remember(o.site);
                if(o.kind==='bay')this.raid.director?.observeBay(this);
                else if(o.kind)this.raid.director?.inspected(this,o);
                if(o.open && o.kind==='vault' && this.story?.site===o.site && !this.story.searched){
                    this.story={...this.story,searched:true};
                    this.dirty=true;
                }
            } else if(!o.open && o.kind!=='decoy' && d<nearest){
                nearest=d;close=o;
            }
            if(o.item){
                if(!detected)continue;
                this.loot.push(o);
            }else{
                // Retain already seen physical hardware around a corner.
                // Its mesh is depth-tested, its marker is not drawn through steel.
                // Let the physical silhouette resolve well before a positive radar
                // identification. Do not send an inventory or a hidden socket.
                if(detected || !this.pilot.bot && !this.known.has(o.id) && d<2000**2 && clear(o.position,o.id))this.known.add(o.id);
                if(!this.known.has(o.id) || d>2400**2)continue;
                this.objects.push(o);
            }
            fingerprint+=o.id+(detected?'!':'.')+(o.open?1:o.working??0)+(o.active?'a':'')+(o.damaged?'d':'')+(o.moving?'m':'')+(o.revision??'')+'|';
        }
        if(close){
            if(this.signalId!==close.id || dist2(this.signal.origin,from)>220**2){
                this.signalId=close.id;
                this.signal={direction:rounded(bearing(from,close.position),.12),origin:rounded(from,10),
                    kind:close.kind??(close.item?'cargo':'slip')};
                this.dirty=true;
            }
        }else if(this.signal){
            this.signal=this.signalId=undefined;
            this.dirty=true;
        }
        if(!this.pilot.bot)this.raid.director?.wakes.read(this,from,reach,clear);
        this.locate(actor,pulse);
        if(this.last!==fingerprint){this.last=fingerprint;this.dirty=true;}
    }
}

// A relay's sweep and a portable decoy produce a coarse return, never a
// firing solution. Cover still matters inside the local sweep volume.
export function sweepReturns(raid,actor,actors,rx) {
    const {sector,world}=raid;
    const pos=actor.position;
    for(const gate of sector.gates) {
        if(!gate.cycle || gate.cycle.open || dist2(pos,gate.position)>SWEEP_RANGE**2)continue;
        for(const b of actors){
            if(b===actor || rx.tracks.has(b.id) || dist2(b.position,gate.position)>SWEEP_RANGE**2)continue;
            if(!world.session.lineBlocked(eye.fromArray(gate.position),point.fromArray(b.position)))
                rx.returns.push({position:rounded(b.position,100)});
        }
    }
    const sweep=sector.activity;
    if(sweep?.kind==='sweep' && dist2(pos,sweep.position)<1800**2){
        for(const b of actors){
            if(b===actor || rx.tracks.has(b.id) || dist2(b.position,sweep.position)>sweep.radius**2)continue;
            if(!world.session.lineBlocked(eye.fromArray(sweep.position),point.fromArray(b.position)))
                rx.returns.push({position:rounded(b.position,150)});
        }
    }
    for(const lure of raid.decoys){
        if(lure.owner===actor.id || dist2(pos,lure.position)>2400**2)continue;
        if(!world.session.lineBlocked(eye.fromArray(pos),point.fromArray(lure.position)))
            rx.returns.push({position:rounded(lure.position,50)});
    }
}
