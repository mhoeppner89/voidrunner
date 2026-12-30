import { Vector3 } from 'three';
export { MatchFlight } from './matchFlight.js';
import { FlightInteraction } from '../flightInteraction.js';
import { t } from '../i18n.js';
import { paintCourseGate } from '../courseGates.js';
import { createLootVisual, createLootVisualResources, poseLoot } from '../lootVisuals.js';
import { GATE_RADIUS } from './blackBox.js';
import { CONTACT_RANGE, HARDWARE_RADIUS, HOLD, WORK_RANGE, GATE_CHARGE, SLIP_CHARGE, CORE_SECONDS, inStorm, dist2, km,
    cacheCommand, gateCommand, gateSeconds, isSlip, GATE_PICKUP_RANGE, workSeconds, cargoValue, replaceable } from './driftRules.js';
import { DRIFT_CARGO } from './driftHangar.js';
import { courseTo, nearestSite, rejoinLeg } from './driftCourse.js';
import { DriftBay, doorTravel } from './driftBay.js';
import { DriftWeather } from './driftWeather.js';
import { DriftArt } from './driftArt.js';
import { prepareDriftField } from './driftLayout.js';
import { dispatch } from './driftDispatch.js';
import { approachHint, commandLabel, exitSeconds, gateName, incidentName, objectName, signalName, shortSiteName, siteName, towLogs } from './driftLabels.js';

const axis = new Vector3(0,0,1), tmp = new Vector3(), nextPoint = new Vector3();
const ink = {common:'#ffdb83',uncommon:'#7bf6a7',rare:'#8fc6ff',epic:'#d5a5ff'};
const executable = new Set(['power','unlock','call','rush','burn','slip','restart']);
const messages = {
    exposed:'GATE ALERT',hail:'TRANSMITTING',friendly:'HOLD FIRE',rally:'RENDEZVOUS',answer:'COPY · HOLDING FIRE',
    burn:'CORE SPENT',rush:'CORE SPENT',slip:'KEY ACCEPTED',retire:'GATE CLOSED',final:'LAST EXIT',
    out:'EXTRACTED',log:'TUG SIGNAL · SEE CHART',fix:'TUG LOCATED',manifest:'BLACK BOX LOCATED',
    clamp:'CLAMP HIT',breach:'CARGO RELEASED',unlock:'VAULT OPEN',interrupted:'OUT OF REACH',
    trail:'DRIVE TRAIL · SIGNALS',
    repair:'REPAIRING HULL',decoy:'DECOY DEPLOYED',drop:'CARGO RELEASED',
};
const alerts = {aim:'radar-jam',restart:'gateArm',exposed:'radar-jam',call:'gateArm',slip:'gateArm',out:'gateCross',take:'reward',fix:'scan',heard:'radar-jam',
    breach:'reward',log:'scan',incident:'scan',manifest:'reward',clamp:'hit',retire:'gateSwell',final:'gateSwell'};
const paid = new Set(['unlock','burn','rush','slip']);
export class DriftFlight {
    control = new FlightInteraction();
    static prepareField = prepareDriftField;
    constructor(session) {
        this.session = session;
        session.ui?.root?.classList?.add('in-drift');
        this.crates = new Map();
        this.rings = new Map();
        this.position = new Vector3();
        this.bearing = [0,0,0];
        this.models = [];
        this.trail = [];
        this.finds = [];
        this.art = new DriftArt(session.renderer.scene);
        this.weather=new DriftWeather(session.renderer.scene);
        this.weather.trace=(from,to)=>{
            const hull=session.firstObstacleHit(from,to);
            if(!session.driftBay)return hull;
            const nearest=session.driftBay.trace(from,to,hull??1);
            return nearest<1?nearest:hull;
        };
        this.ready=Promise.all([this.art.prepare(session.renderer),this.weather.prepare(session.renderer)]);
    }

    // One static batch per part. Only rebuild the list after a survey packet.
    reconcile(sector) {
        const {renderer} = this.session;
        for (const [id,mesh] of this.crates) {
            if (sector.loot.some(l=>l.id===id)) continue;
            mesh.removeFromParent();
            this.crates.delete(id);
        }
        for (const {id,item,position} of sector.loot) {
            if (this.crates.has(id)) continue;
            const resources = renderer.combatLootResources ??= createLootVisualResources();
            const mesh = createLootVisual({id,position,container:'CargoM',prize:true,lootRarity:DRIFT_CARGO[item].rarity},resources);
            mesh.traverse(o=>o.raycast=()=>{});
            this.crates.set(id,mesh);
            renderer.scene.add(mesh);
        }
        const layout=this.session.driftField?.layout;
        this.fixes=[];
        if(layout && sector.fixes)for(const fix of sector.fixes){
            const anchor=fix.id==='bay'?layout.compartment:layout.sites.find(s=>s.id===fix.site)?.anchor;
            if(anchor?.approach)this.fixes.push({...fix,position:anchor.approach,lanes:anchor.lanes});
        }
        this.courseNodes=this.fixes.length?[...sector.gates,...this.fixes]:sector.gates;
        this.models.length=0;
        for(const obj of sector.objects){
            if(obj.kind==='bay'){
                const bay=this.session.driftBay??=new DriftBay(obj);
                if(obj.open && !this.bayCleared)this.weather.refresh();
                this.bayCleared=obj.open;
                bay.move(obj,this.tick);
            }
            this.models.push({...obj,state:obj.open?'open':obj.working||obj.active||obj.damaged||obj.moving?'working':'idle',
                progress:obj.kind==='bay'?doorTravel(obj,this.tick):obj.damaged ? .5 : obj.active ? .15 : 0});
        }
        for (const g of sector.gates) {
            const {id,position,axis:normal,cycle}=g;
            const slip=isSlip(g);
            this.models.push({id,position,axis:normal,kind:slip?'slip':'gate',
                state:g.closed||g.fault?'closed':cycle?.open?'open':cycle||g.busy||g.surge?'working':'idle',
                until:!cycle?.open&&cycle?.until,duration:slip?SLIP_CHARGE:cycle?.burnt?GATE_CHARGE-CORE_SECONDS:GATE_CHARGE});
            if(slip)continue;
            let ring = this.rings.get(id);
            if (!ring) {
                ring = renderer.courseGate('drift-'+id);
                ring.position.fromArray(position);
                ring.scale.setScalar(GATE_RADIUS);
                ring.quaternion.setFromUnitVectors(axis,tmp.fromArray(normal));
                this.rings.set(id,ring);
                renderer.scene.add(ring);
            }
            paintCourseGate(ring,g.closed||g.fault?0x9a493b:g.surge?0x88ffff:cycle?(cycle.open?0x45ff95:0xffae38):0x49bdff,g.closed ? .17 : cycle ? 1 : .48);
        }
    }

    animate(tick) {
        for(const model of this.models)if(model.kind==='bay' && model.moving){
            this.session.driftBay.move(model,tick);
            model.progress=this.session.driftBay.progress;
        }else if(model.until){
            model.progress=Math.max(0,Math.min(1,1-(model.until-tick)/(60*(model.duration??workSeconds(model.kind)))));
        }
        const time=tick/60;
        for (const mesh of this.crates.values()) poseLoot(mesh,time);
        const {camera}=this.session.renderer;
        this.art.update(this.models,camera.position,time);
        this.weather.update(this.sector?.activity,this.sector?.warning,camera,time,this.remaining);
    }

    destination(id) {
        if(id==='tug'&&this.sector.story?.phase==='fix')return {id,position:this.sector.story.position};
        return (this.courseNodes??this.sector.gates).find(g=>g.id===id) ?? this.chart.sites.find(s=>s.id===id);
    }

    setCourse(id,covered=false) {
        const dest=this.destination(id);
        if(!dest||dest.closed)return false;
        this.route=courseTo(this.chart,this.me.position.slice(),dest,covered,this.courseNodes);
        this.dest=id;
        this.returnTrip=dest.spent || id==='bay' && this.sector.job?.id==='cleared';
        this.leg=1;
        this.rejoinAt=this.tick+12;
        this.refreshRoute();
        return true;
    }

    refreshRoute() {
        const target=this.destination(this.dest);
        if(!target||target.closed){
            const viable=this.sector.gates.find(g=>g.closesAt===0);
            if(viable&&!viable.closed)return this.setCourse(viable.id);
            this.nextPoint=undefined;
            return;
        }
        // A selected approach is a lead. Once this pilot has seen the
        // empty compartment, stop pointing back at it on departure.
        if(!this.returnTrip && (target.spent || target.id==='bay' && this.sector.job?.id==='cleared')){
            this.nextPoint=undefined;
            this.arrived=this.finalLeg=true;
            return;
        }
        const {points}=this.route;
        const pos=this.me.position;
        // Check a possible shortcut at most five times a second. A route
        // on the far side of the hull remains off limits until it is clear.
        if(this.leg<points.length-1 && this.tick>=this.rejoinAt){
            this.rejoinAt=this.tick+12;
            const join=rejoinLeg(points,this.leg,pos);
            if(join>this.leg && !this.session.lineBlocked(tmp.fromArray(pos),nextPoint.fromArray(points[join])))
                this.leg=join;
        }
        // A near miss counts. Ease past intermediates instead of asking the
        // pilot to turn around for a point two ship lengths behind them.
        while(this.leg<points.length-1){
            const current=points[this.leg],next=points[this.leg+1];
            const gap=dist2(pos,current);
            if(gap>55**2 && (gap>230**2 || dist2(pos,next)>dist2(current,next)
                || this.session.lineBlocked(tmp.fromArray(pos),nextPoint.fromArray(next))))break;
            this.leg++;
        }
        this.nextPoint=points[this.leg];
        this.finalLeg=this.leg===points.length-1;
        this.destinationName=this.dest==='tug'?t('Recovery tug'):target.kind?objectName(target):target.axis?gateName(target):shortSiteName(this.dest);
        this.nextName=this.finalLeg?this.destinationName:t('Passage {n}',{n:this.leg});
        this.arrived=this.finalLeg && dist2(pos,this.nextPoint)<165**2;
    }

    // Prioritise the newest useful transmission when the pilot opens
    // Signals. A moving bearing or a countdown isn't a new message.
    readReceiver(previous,sector,reading) {
        const last=sector.reports?.[0],old=previous?.reports?.[0];
        let key;
        if(sector.opening && !previous?.opening)key='opening';
        if(sector.docket && !previous?.docket)key='docket';
        if(sector.wake && sector.wake.tick!==previous?.wake?.tick)key='wake';
        if(last && (last.id!==old?.id || last.at!==old?.at))key=last.id;
        if(sector.job && sector.job.id!==previous?.job?.id)key='job';
        if(sector.story && sector.story.phase!==previous?.story?.phase)key='tow';
        if(sector.activity && sector.activity.kind!==previous?.activity?.kind)key='activity';
        if(sector.hail && sector.hail.until!==previous?.hail?.until)key='hail';
        if(key){
            this.latestLog=key;
            this.unread=!reading;
        }
    }

    update(controller,tick,me) {
        const {sector} = controller.state;
        const chart=controller.flight.fit?.chart;
        if(!me||!sector||!chart)return;
        this.chart=chart;
        this.me=me;
        this.tick=tick;
        this.remaining=controller.remainingSeconds;
        if(!me.deployTicks){
            // Only our flight recorder knows the route. Sample by distance
            // and simplify it in place on an unusually long sortie.
            const path=this.trail;
            if(!path.length || dist2(path.at(-1),me.position)>=60**2){
                if(path.length===512){
                    for(let i=1;i<256;i++)path[i]=path[i*2];
                    path.length=256;
                }
                path.push([...me.position]);
            }
        }
        this.crew=controller.localPilot().team==='crew';
        this.sortie=controller.localPilot().sortie;
        this.launchIntel??=new Set(this.sortie.intel);
        this.cargo=this.sortie.cargo;
        this.value=cargoValue(this.cargo);
        const changed=this.sector!==sector;
        if(changed){
            const oldGate=this.gate;
            this.readReceiver(this.sector,sector,controller.screen==='score' && controller.driftPanel==='log' && !controller.confirmLeave);
            this.sector=sector;
            this.reconcile(sector);
            if(oldGate && !oldGate.cycle?.open && sector.gates.find(g=>g.id===oldGate.id)?.cycle?.open){
                this.session.audio.play('gateSwell',.55);
            }
        }
        if(this.calls?.length && tick>=this.radioAt)this.speak(this.calls.shift());
        if(!this.route)this.setCourse(nearestSite(chart,me.position).id);
        else if(this.dest==='tug' && sector.story?.phase==='resolved')this.setCourse(sector.story.site);
        else this.refreshRoute();
        this.position.fromArray(me.position);
        this.nearby(controller.localId);
        const last=sector.alerts?.at(-1);
        const report=last?.until>tick?last:sector.story?.phase==='signal'?sector.story:sector.signal;
        this.signal=report;
        if(report){
            this.signalText=signalName(report.kind??'tug');
            for(let i=0;i<3;i++)this.bearing[i]=me.position[i]+report.direction[i]*3500;
        }
    }

    // Work and navigation are independent of weapon tracking. Pilot choices
    // outrank proximity. Never turn a remembered silhouette into a sensor fix.
    nearby(localId) {
        const {gates,objects,loot}=this.sector;
        const pos=this.me.position;
        const contacts=this.contacts??=[];
        contacts.length=0;
        this.near=this.blocked=false;
        this.action=this.target=this.gate=undefined;
        this.seconds=0;
        let best=Infinity, obstructed, hiddenSelection;
        const look=this.forward;
        for(const list of [gates,objects,loot])for(const o of list){
            if(o.open || o.kind==='decoy')continue;
            const selected=this.selectedId===o.id;
            if(o.contact===false){
                if(selected)hiddenSelection=o;
                continue;
            }
            const gate=list===gates;
            const d=dist2(pos,o.position);
            const near=d<=(gate?CONTACT_RANGE:WORK_RANGE)**2;
            if(gate && !near && d>GATE_PICKUP_RANGE**2 && !selected)continue;
            if(this.session.lineBlocked(tmp.fromArray(o.position),this.position,o.id)){
                if(selected)hiddenSelection=o;
                else if(gate && near)obstructed=o;
                continue;
            }
            contacts.push(o);
            const action=gate?gateCommand(o,this.remaining,this.cargo):o.item?'take':cacheCommand(o,this.cargo,localId);
            // Distant rings are navigation points. Keep the chosen course
            // visible until a pilot selects one or flies into call range.
            if(gate && !near && !selected)continue;
            const alignment=tmp.fromArray(o.position).sub(this.position).normalize().dot(look);
            const score=selected?-1e8:action==='working'||action==='restarting'&&o.restart.mine?-1e7:
                near && executable.has(action)?d-1e6:
                near && gate && o.cycle?d-1e5:d*(1.55-alignment);
            if(score>=best)continue;
            this.target=o;
            this.gate=gate?o:undefined;
            this.near=near;
            this.action=action;
            best=score;
        }
        // A temporary obstruction must never switch a held action onto a
        // neighbouring object. Keep the choice, suppress its fix and disarm J.
        if(hiddenSelection){
            this.blocked=true;
            this.target=hiddenSelection;
            this.gate=gates.includes(hiddenSelection)?hiddenSelection:undefined;
            this.near=false;
            this.action=undefined;
        }else if(this.target?.id!==this.selectedId)this.selectedId=undefined;
        if(!this.target && obstructed){
            this.blocked=true;
            this.target=this.gate=obstructed;
        }
        const timer=this.gate?.cycle??this.gate?.restart??(this.target?.working?this.target:null);
        if(timer)this.seconds=gateSeconds(timer,this.tick);
        this.full=this.target?.item && this.cargo.length>=HOLD && replaceable(this.cargo,this.target.item)<0;
    }

    get forward() {
        return this.session.renderer.camera.getWorldDirection(this.look??=new Vector3());
    }

    select(contact, match) {
        this.selectedId=contact.id;
        match.pendingActions.targetId=null;
        this.nearby(match.controller.localId);
    }

    pick(x,y,match) {
        const {renderer}=this.session;
        const rect=renderer.renderer.domElement.getBoundingClientRect();
        if(!rect.width || !rect.height)return false;
        const px=(x-rect.left)*renderer.viewportWidth/rect.width;
        const py=(y-rect.top)*renderer.viewportHeight/rect.height;
        let best=Infinity, hit;
        for(const contact of this.contacts??[]){
            const p=renderer.projectToScreen(contact.position);
            if(!p.visible)continue;
            const d=Math.hypot(p.x-px,p.y-py);
            const radius=renderer.viewportHeight/(2*Math.tan(renderer.camera.fov*Math.PI/360))
                *(this.sector.gates.includes(contact)?GATE_RADIUS:HARDWARE_RADIUS[contact.kind]??8)
                /Math.max(1,km(this.me.position,contact.position));
            if(d<=Math.max(22,radius) && d<best){best=d;hit=contact;}
        }
        if(hit){
            this.select(hit,match);
            return true;
        }
        // The large derelicts are scenery, not individual loot sockets.
        // Trace the same solid sections as the flight simulation, including
        // gaps and intervening debris, and plot the wreck's safe approach.
        const camera=renderer.camera;
        const end=tmp.set(2*px/renderer.viewportWidth-1,1-2*py/renderer.viewportHeight,.5)
            .unproject(camera).sub(camera.position).setLength(this.chart.limit*2).add(camera.position);
        const section=this.session.firstObstacleHitInfo(camera.position,end);
        if(!section?.obstacle.modelWreckId)return false;
        const point=end.lerp(camera.position,1-section.t).toArray();
        const site=nearestSite(this.chart,point);
        if(!site || !this.setCourse(site.id))return false;
        this.selectedId=undefined;
        // A lock or nearby hardware still owns the right monitor.
        if(this.me.targetId || this.target)this.session.setOwnMonitorStatus(shortSiteName(site.id));
        return true;
    }

    cycleCourse() {
        if(!this.chart || !this.sector)return;
        const options=[...this.chart.sites,...this.courseNodes];
        if(this.sector.story?.phase==='fix')options.push(this.destination('tug'));
        const active=options.filter(o=>!o.closed && !o.spent);
        if(active.length)this.setCourse(active[(active.findIndex(o=>o.id===this.dest)+1)%active.length].id);
    }

    radar(add) {
        if(!this.arrived && this.nextPoint && !(this.finalLeg && this.selectedId===this.dest && this.gate))
            add(this.nextPoint,'drift',false,0,true);
        for(const c of this.contacts??[]){
            const gate=this.sector.gates.includes(c);
            if(gate && c.id===this.dest && !this.arrived && this.finalLeg && c.id!==this.selectedId)continue;
            const mark=add(c.position,c.item?'pickup':gate?'location':'wreck',c.id===this.selectedId);
            if(mark){
                mark.surveyed=true;
                if(c.item)mark.lootRarity=DRIFT_CARGO[c.item].rarity;
            }
        }
    }

    get available() {
        return this.near && !this.blocked && executable.has(this.action)?this.action:undefined;
    }

    interact(controller, actions, now) {
        const verb=this.available;
        if(this.control.update(actions.autopilot, actions.autopilotHeld, now, this.target?.id, verb)){
            controller.gate(this.target.id,verb);
        }else if(actions.autopilot && !verb && !this.target){
            this.session.setOwnMonitorStatus(t('No interaction in range'),1400);
        }
    }

    useTool(controller) {
        const {tool,toolUsed}=this.sortie??{};
        if(!tool||toolUsed)return;
        if(tool==='repair'&&this.me.hull>=this.session.playerStats().hull){
            this.session.setOwnMonitorStatus(t('HULL INTACT'),1600);
            return;
        }
        controller.gate(tool,'tool');
    }

    hud(model,time) {
        if(!this.me)return;
        const {action,target,me}=this;
        const verb=this.available;
        this.control?.show(target?.id,verb,paid.has(verb));
        model.canCoast=true;
        model.coasting=this.coasting;
        const tool=this.sortie?.tool;
        model.device=tool && !this.sortie.toolUsed ? {tool,ready:true,steps:0} : undefined;
        model.wingCall=verb?commandLabel(verb,target,this.seconds):undefined;
        model.confirmProgress=this.control?.progress??0;
        // The switch is a readout between actions. A visible exit can close
        // before the nominal green window ends, even on a selected course.
        const destination=this.dest && this.destination(this.dest);
        const gate=this.gate ?? (!target && destination?.axis ? destination : undefined);
        const cycle=gate?.cycle;
        const gateClock=cycle && commandLabel(cycle.open?'cross':'charging',gate,exitSeconds(gate,this.tick,this.remaining));
        model.disabledCall=gateClock || (this.blocked?t('BLOCKED'):this.near && commandLabel(action,target,this.seconds))
            || t('CARGO')+' '+this.cargo.length+'/'+HOLD;
        const root=this.session.ui?.root;
        const plate=cycle?.open?'exit':cycle||action==='working'||action==='restarting'?'timer':'idle';
        if(root && root.dataset.driftPlate!==plate)root.dataset.driftPlate=plate;
        const activity=this.sector?.activity;
        const radiation=activity?.kind==='radiation' && dist2(me.position,activity.position)<=activity.radius**2;
        const exposed=radiation && !this.sector.sheltered;
        const sentry=this.sector?.sentryUntil>this.tick;
        const turnBack=!exposed && !sentry && km(me.position,this.chart.center)>this.chart.limit-180;
        this.warning=exposed || sentry || turnBack;
        root?.classList?.toggle('drift-warning',this.warning);
        const tracking=model.target?.kind==='ship' && !this.selectedId;
        // When the gun is already on the right display, keep the left warning factual.
        // Up close, disarming it also breaks the track.
        const facingSentry=sentry && !tracking && target?.kind==='sentry' && action==='power' && !this.blocked;
        let status=model.ownMonitorStatus && (model.ownMonitorSummary || model.ownMonitorStatus);
        if(exposed)status=t('RADIATION · TAKE COVER');
        else if(sentry)status=facingSentry?t('SENTRY LOCK'):t('SENTRY · BREAK AWAY');
        else if(turnBack)status=t('TURN BACK · {time}',{time});
        else if(tracking && verb==='burn')status=gateClock;
        else if(!status) {
            const d=destination?.axis&&!destination.cycle&&!isSlip(destination)?km(me.position,destination.position):0;
            const hot=!me.dark || !this.coasting && me.throttle>.85;
            status=hot && d>GATE_PICKUP_RANGE && d<GATE_PICKUP_RANGE+540?t(me.dark?'GATE RADAR · COAST':'GATE RADAR · XPDR OFF'):
                radiation?t('IN COVER · {s}s',{s:Math.max(0,Math.ceil(this.remaining-activity.endsAt))}):
                this.sector?.arrayUntil>this.tick?t('SILENT SWEEP · {s}s',{s:Math.ceil((this.sector.arrayUntil-this.tick)/60)}):
                inStorm(me.position,activity)?t('RADAR WEAK'):
                this.coasting?t('COAST'):me.dark?t('DARK'):t('XPDR ON');
        }
        model.ownMonitorStatus=model.ownMonitorSummary=turnBack?status:time+'  '+status;
        if(tracking)return;
        const pos=target?.position??this.nextPoint;
        if(!pos)return;
        const name=target?this.gate?gateName(target):objectName(target):this.nextName;
        const hint=this.blocked?t('MOVE INTO CLEAR SIGHT'):
            facingSentry && !this.near?t('Fire or evade'):
            target?approachHint(target,action,this.full,this.near):
            !this.finalLeg?this.destinationName:this.dest==='tug'?t('Search for the tug'):
            this.dest==='bay'?t(this.sector.job?.id==='cleared'?'Bay searched':'Look for the bay door'):
            cycle?approachHint(gate,cycle.open?'cross':'charging'):gate?t('Approach the gate'):t('Search the wreck');
        model.target={name,distance:km(me.position,pos),kind:'drift',objectKind:gate?'jump':'wreck',readout:hint.toUpperCase()};
        if(target?.item)model.target.contents={material:DRIFT_CARGO[target.item].price+' cr'};
        if(verb==='burn')model.target.contents={material:gateClock};
    }

    display(signals) {
        if(!this.me)return 0;
        const {target,action}=this;
        // While tracking a ship, leave course and survey contacts on radar.
        // Keep the approach cue for a live extraction or a nearby control.
        const tracking=this.me.targetId && !this.selectedId;
        if(tracking && !this.near)return 0;
        let n=0;
        if(target && !this.blocked) {
            const label=this.gate?gateName(target):objectName(target);
            const color=target.item?ink[DRIFT_CARGO[target.item].rarity]:action==='cross'?'#69ffae':'#ffce79';
            signals.point(n++,target.position,label,color);
        }
        const nearby=this.arrived||target && dist2(target.position,this.nextPoint??target.position)<420**2;
        if(this.nextPoint && !nearby && !this.near && !this.gate && !this.selectedId)
            signals.point(n++,this.nextPoint,this.nextName,'#7ae1fb');
        // A passive lead or engine echo can wait while the pilot evades.
        // Keep the bearing of incoming gunfire available.
        if(this.signal && (!this.warning || this.signal.kind==='shot') && n<2 && !this.near && (!target||this.signal.until) && !tracking)
            signals.point(n++,this.bearing,this.signalText,this.signal.until?'#ff8b67':'#e2b9ff',false,true);
        return n;
    }

    speak(event) {
        const d=dispatch(event.kind);
        if(!d)return;
        const ms=Math.min(8000,Math.max(4400,d.text.length*57));
        this.radioAt=(this.tick??0)+Math.ceil(ms*.06)+24;
        // The narrow callsign field stops at 12 characters. Keep the
        // bearing with the spoken line so the whole location stays legible.
        this.session.ui.showPilotLine(d.from,shortSiteName(event.site)+' · '+d.text,'neutral',ms,false,
            'independent',undefined,d.from,undefined,true);
        this.session.audio.play('scan',.34);
    }

    receive(event,controller) {
        const {action,gate,kind,item}=event;
        if(action==='chart'||action==='salvage')return;
        // The receiver already shows live work, scan and gate state. A
        // timed copy would outlive an interruption or a change of target.
        if(action==='call'||action==='restart'||action==='work'||action==='array'){
            if(alerts[action])this.session.audio.play(alerts[action],.47);
            return;
        }
        if(action==='aim'){
            this.session.audio.play(alerts.aim,.47);
            return;
        }
        if(action==='dispatch'){
            // Combine simultaneous developments. An imminent threat breaks
            // in straight away. Keep the rest on the live chart for review.
            const urgent=kind==='ambush'||kind==='radiation'||kind==='flare'||kind==='fracture';
            if(urgent || !(this.tick<this.radioAt)){
                if(urgent && this.calls)this.calls.length=0;
                this.speak(event);
            }else if((this.calls??=[]).length<2)this.calls.push(event);
            return;
        }
        const cargo=action==='take'&&DRIFT_CARGO[item];
        if(cargo&&this.me&&(!this.finds.length || dist2(this.finds.at(-1),this.me.position)>180**2))
            this.finds.push([...this.me.position]);
        const text=action==='clamp'&&kind==='sentry'?t('SENTRY HIT'):action==='breach'&&kind==='sentry'?t('SENTRY DISABLED'):
            cargo?t(cargo.name)+' · '+cargo.price+' cr':action==='incident'?incidentName(kind):
            action==='heard'?signalName(kind):messages[action]&&t(messages[action]);
        if(!text)return;
        const from=event.from && controller.state.players.find(p=>p.id===event.from);
        // Put a real call in the cockpit and its log. Keep mechanical
        // noises and automated warnings on the instruments.
        const {ui}=this.session;
        const line=(who,body,ally=false)=>ui.showPilotLine(who,body,ally?'ally':'neutral',4400,false,
            ally?'concord':'independent',from?.slot,who,undefined,true);
        if(action==='log'||action==='manifest'){
            const log=towLogs[event.record]??towLogs[0];
            line(t(action==='log'?'Recovery One':'Tow Two'),t(log[action==='log'?0:1]));
        }else if(action==='incident' && kind==='distress'){
            line(t('Freighter'),shortSiteName(event.site)+' · '+t('Our batteries are dead. Can anyone get close enough to give us a jump?'));
        }else if(from){
            if(action==='rally')line(from.name,t('Meet at {site}',{site:siteName(event.site)}),true);
            if(action==='friendly')line(from.name,t('“Hold your fire. I’m just passing through.”'));
            if(action==='answer')line(from.name,t('“Copy. I’ll hold my fire.”'));
        }
        const notice=[from?.name,text,gate].filter(Boolean).join(' · ');
        this.session.setOwnMonitorStatus(notice,action==='take'?1550:2600,cargo?'+'+t(cargo.name):text+(gate?' '+gate:''));
        if(action==='heard' && event.direction){
            // Preserve the angle but hide the range. Each intercepted
            // signal has a recognisable sound even with the chart closed.
            const [x,y,z]=this.session.save.player.position;
            const [dx,dy,dz]=event.direction;
            const effect={shot:'laser',approach:'scan',call:'gateArm',breach:'hit',cut:'radar-jam',decoy:'flyby',distress:'scan',reactor:'gateSwell'}[kind];
            this.session.playWorldSound(effect??'scan',.42,x+dx*115,y+dy*115,z+dz*115,kind==='cut'?.74:.93);
        }else this.session.audio.play(alerts[action]??'scan',.47);
    }

    dispose() {
        this.session.ui?.root?.classList?.remove('in-drift','drift-warning');
        if(this.session.ui?.root)delete this.session.ui.root.dataset.driftPlate;
        this.session.driftBay=undefined;
        this.art?.dispose();
        this.weather?.dispose();
        for (const mesh of this.crates.values()) mesh.removeFromParent();
        for (const ring of this.rings.values()) {
            ring.removeFromParent();
            this.session.renderer.disposeObject(ring);
        }
    }
}
