import { Vector3 } from 'three';
export { MatchFlight } from './matchFlight.js';
import { t } from '../i18n.js';
import { paintCourseGate } from '../courseGates.js';
import { createLootVisual, createLootVisualResources, poseLoot } from '../lootVisuals.js';
import { GATE_RADIUS } from './blackBox.js';
import { CONTACT_RANGE, HOLD, WORK_RANGE, GATE_CHARGE, SLIP_CHARGE, CORE_SECONDS, inStorm, dist2, km,
    cacheCommand, gateCommand, gateSeconds, isSlip, GATE_PICKUP_RANGE, workSeconds, cargoValue, replaceable } from './driftRules.js';
import { DRIFT_CARGO } from './driftHangar.js';
import { courseTo, nearestSite, rejoinLeg } from './driftCourse.js';
import { DriftBay, doorTravel } from './driftBay.js';
import { DriftWeather } from './driftWeather.js';
import { DriftArt } from './driftArt.js';
import { prepareDriftField } from './driftLayout.js';
import { dispatch } from './driftDispatch.js';
import { approachHint, commandLabel, gateName, incidentName, objectName, signalName, shortSiteName, siteName, towLogs } from './driftLabels.js';

const axis = new Vector3(0,0,1), tmp = new Vector3(), nextPoint = new Vector3();
const ink = {common:'#ffdb83',uncommon:'#7bf6a7',rare:'#8fc6ff',epic:'#d5a5ff'};
const executable = new Set(['power','unlock','read','call','rush','burn','slip','restart']);
const messages = {
    exposed:'GATE ALERT',hail:'TRANSMITTING',friendly:'HOLD FIRE',rally:'RENDEZVOUS',answer:'COPY · HOLDING FIRE',
    call:'GATE CHARGING',burn:'CORE SPENT',rush:'CORE SPENT',slip:'KEY ACCEPTED',retire:'GATE CLOSED',final:'LAST EXIT',
    out:'EXTRACTED',log:'TUG SIGNAL · SEE CHART',fix:'TUG LOCATED',manifest:'BLACK BOX LOCATED',
    work:'HOLD POSITION',clamp:'CLAMP HIT',breach:'CARGO RELEASED',unlock:'VAULT OPEN',interrupted:'OUT OF REACH',
    trail:'DRIVE TRAIL · SIGNALS',restart:'RESTARTING GATE',array:'SILENT SWEEP · 20 s',
    repair:'REPAIRING HULL',decoy:'DECOY DEPLOYED',drop:'CARGO RELEASED',
};
const alerts = {aim:'radar-jam',restart:'gateArm',exposed:'radar-jam',call:'gateArm',slip:'gateArm',out:'gateCross',take:'reward',fix:'scan',heard:'radar-jam',
    breach:'reward',log:'scan',incident:'scan',manifest:'reward',clamp:'hit',retire:'gateSwell',final:'gateSwell'};
const validLog = (obj,story) => obj.kind==='relay'&&!story || obj.kind==='tug'&&story?.phase!=='resolved';

export class DriftFlight {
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

    nearby(localId) {
        const {gates,objects,loot,story}=this.sector;
        const {position:pos}=this.me;
        this.gate=undefined;
        this.near=this.blocked=false;
        this.action=this.target=undefined;
        this.seconds=0;
        let range=Infinity;
        for(const gate of gates) {
            const d=dist2(pos,gate.position);
            if(d>CONTACT_RANGE**2 || d>=range)continue;
            range=d;
            this.gate=gate;
        }
        if(this.gate) {
            const gate=this.gate;
            this.near=true;
            this.target=gate;
            this.blocked=this.session.lineBlocked(tmp.fromArray(gate.position),this.position);
            this.action=gateCommand(gate,this.remaining,this.cargo);
            if(gate.cycle || gate.restart)this.seconds=gateSeconds(gate.cycle??gate.restart,this.tick);
            return;
        }
        // Prefer actionable hardware in reach. Otherwise show a single local
        // contact, chosen by aim and distance. Never mark it through a wall.
        let best=Infinity;
        const look=this.forward;
        for(const list of [loot,objects])for(const o of list) {
            const d=dist2(pos,o.position);
            if(o.kind==='decoy'||o.contact===false)continue;
            const read=o.open&&validLog(o,story);
            if(o.open&&!read)continue;
            const command=o.item?'take':read?'read':cacheCommand(o,this.cargo,localId);
            const actionable=d<=WORK_RANGE**2 && executable.has(command);
            const zoom=tmp.fromArray(o.position).sub(this.position).normalize().dot(look);
            const score=command==='working'?-1e6:actionable?d-3e4:d*(1.55-zoom);
            if(score>=best||this.session.lineBlocked(tmp.fromArray(o.position),this.position,o.id))continue;
            this.target=o;
            this.near=d<=WORK_RANGE**2;
            this.action=command;
            best=score;
        }
        if(this.target?.working)this.seconds=gateSeconds(this.target,this.tick);
        this.full=this.target?.item && this.cargo.length>=HOLD && replaceable(this.cargo,this.target.item)<0;
    }

    get forward() {
        return this.session.renderer.camera.getWorldDirection(this.look??=new Vector3());
    }

    press(controller) {
        if(!this.sector)return;
        if(this.blocked)return controller.flightMenu();
        if(this.near && executable.has(this.action))controller.gate(this.target.id,this.action);
        else controller.flightMenu();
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
        const active=this.near||this.gate;
        model.wingCall=this.blocked?t('BLOCKED'):commandLabel(active?action:null,target,this.seconds);
        const activity=this.sector?.activity;
        const radiation=activity?.kind==='radiation' && dist2(me.position,activity.position)<=activity.radius**2;
        const exposed=radiation && !this.sector.sheltered;
        const coast=this.coasting?t('COAST'):me.dark?t('DARK'):t('XPDR');
        if(exposed || this.sector?.sentryUntil>this.tick){
            model.ownMonitorStatus=model.ownMonitorSummary=exposed?t('RADIATION · TAKE COVER'):t('SENTRY · BREAK AWAY');
        }else if(!model.ownMonitorStatus) {
            const urgent=km(me.position,this.chart.center)>this.chart.limit-180;
            const door=this.dest && this.destination(this.dest);
            const d=door?.axis&&!door.cycle&&!isSlip(door)?km(me.position,door.position):0;
            const hot=!me.dark || !this.coasting && me.throttle>.85;
            model.ownMonitorStatus=model.ownMonitorSummary=urgent?t('TURN BACK · {time}',{time}):
                hot && d>GATE_PICKUP_RANGE && d<GATE_PICKUP_RANGE+540?t(me.dark?'GATE RADAR · COAST':'GATE RADAR · XPDR OFF'):
                radiation?t('IN COVER · {s}s',{s:Math.max(0,Math.ceil(this.remaining-activity.endsAt))}):
                this.sector?.arrayUntil>this.tick?t('SILENT SWEEP · {s}s',{s:Math.ceil((this.sector.arrayUntil-this.tick)/60)}):
                inStorm(me.position,this.sector?.activity)?time+' · '+t('RADAR WEAK'):
                time+' · '+this.cargo.length+'/'+HOLD+' · '+coast;
        }else if(model.ownMonitorStatus===this.notice)model.ownMonitorSummary=this.notice;
        if(model.target?.kind==='ship')return;
        const pos=target?.position??this.nextPoint;
        if(!pos)return;
        const name=target?this.gate?gateName(target):objectName(target):this.nextName;
        const hint=this.blocked?t('MOVE INTO CLEAR SIGHT'):target?approachHint(target,action,this.full,this.near):
            !this.finalLeg?this.destinationName:this.dest==='tug'?t('Search for the tug'):
            this.dest==='bay'?t(this.sector.job?.id==='cleared'?'Bay searched':'Look for the bay door'):
            this.destination(this.dest)?.axis?t('Approach the gate'):this.signal?this.signalText:t('Search the wreck');
        model.target={name,distance:km(me.position,pos),kind:'drift',objectKind:this.gate?'jump':'wreck',readout:hint.toUpperCase()};
    }

    display(signals) {
        if(!this.me)return 0;
        const {target,action}=this;
        let n=0;
        if(target) {
            const label=this.gate?gateName(target):objectName(target);
            const color=target.item?ink[DRIFT_CARGO[target.item].rarity]:action==='cross'?'#69ffae':'#ffce79';
            signals.point(n++,target.position,label,color);
        }
        const nearby=this.arrived||target && dist2(target.position,this.nextPoint??target.position)<420**2;
        if(this.nextPoint && !nearby && !this.near && !this.gate)
            signals.point(n++,this.nextPoint,this.nextName,'#7ae1fb');
        if(this.signal && n<2 && !this.near && (!target||this.signal.until) && !this.me.targetId)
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
        this.notice=[from?.name,text,gate].filter(Boolean).join(' · ');
        this.session.setOwnMonitorStatus(this.notice,action==='take'?1550:2600);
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
        this.session.ui?.root?.classList?.remove('in-drift');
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
