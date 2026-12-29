import { Vector3, Quaternion, Group, Mesh, BoxGeometry, MeshStandardMaterial, MeshBasicMaterial } from 'three';
import { integrateFlightTurn } from '../flightDynamics.js';
import { paintCourseGate } from '../courseGates.js';
import { createLootVisual, createLootVisualResources } from '../lootVisuals.js';
import { t } from '../i18n.js';
import { GATE_RADIUS } from './blackBox.js';
import { MATCH_STEP } from './matchTiming.js';

// Only the pilot's view turns ahead of the host. Never extrapolate a ship
// through cover. Rebase on acknowledged controls and ease small corrections.
export class LocalTurn {
    orientation=new Quaternion();
    rate=new Vector3();
    target=new Quaternion();
    velocity=new Vector3();
    history=[];
    sent(input,now){
        this.history.push({...input,now});
        if(this.history.length>12)this.history.shift();
    }
    reset(me,now){
        this.life=me.life;
        this.orientation.fromArray(me.rotation);
        this.rate.fromArray(me.angularVelocity);
        this.history.length=0;
        this.time=now;
        this.accumulator=0;
    }
    step(q,rate,cmd,stats,dt){
        integrateFlightTurn(q,rate,cmd.pitch||0,-(cmd.yaw||0),-(cmd.roll||0),stats.angularAcceleration,
            stats.angularDamping,cmd.flightAssist!==false,cmd.afterburner,dt);
    }
    reconcile(me,stats,now){
        if(this.life!==me.life || me.deployTicks>0)return this.reset(me,now);
        while(this.history.length && this.history[0].sequence<=me.ack)this.history.shift();
        this.target.fromArray(me.rotation);
        this.velocity.fromArray(me.angularVelocity);
        for(let i=0;i<this.history.length;i++){
            const cmd=this.history[i],until=this.history[i+1]?.now??now;
            let steps=Math.round((until-Math.max(cmd.now,now-150))/1000/MATCH_STEP);
            while(steps-->0)this.step(this.target,this.velocity,cmd,stats,MATCH_STEP);
        }
        const blend=this.orientation.angleTo(this.target)>.35?1:.32;
        this.orientation.slerp(this.target,blend);
        this.rate.lerp(this.velocity,blend);
        this.time=now;
    }
    draw(player,stats,actions,now,dt){
        if(now-this.time>180)return;
        this.accumulator+=dt;
        while(this.accumulator>=MATCH_STEP){
            this.step(this.orientation,this.rate,actions,stats,MATCH_STEP);
            this.accumulator-=MATCH_STEP;
        }
        this.orientation.toArray(player.rotation);
        player.prevRotation.set(player.rotation);
    }
}

const calls={mark:'Target marked.',help:'On me!',cover:'Covering you.',engage:'Engaging.'};
const actions={open:'RECORDER LOOSE',drop:'CARRIER DOWN',score:'DELIVERED',take:'RECORDER TAKEN',reset:'RECORDER RESET'};
const axis=new Vector3(0,0,1);
function recorder(renderer,box){
    const group=new Group();
    const resources=renderer.combatLootResources??=createLootVisualResources();
    const pod=createLootVisual({position:[0,0,0],lootRarity:'legendary'},resources);
    pod.scale.setScalar(4);
    const cage=new Group();
    const rail=new BoxGeometry(),alloy=new MeshStandardMaterial({color:0x536279,metalness:.48,roughness:.52});
    const stripes=new MeshBasicMaterial({color:0xff9f22});
    // Ruptured freight pallet. The four illuminated clamps are the shootable casing.
    for(let i=0;i<4;i++){
        const side=new Group();
        side.rotation.z=i*Math.PI/2;
        for(const [x,y,z,w,h,d,m] of [[0,12,0,27,3,14,alloy],[0,14,0,11,1,16,stripes],
            [-12,12,0,4,5,24,alloy],[-12,12,10,4.2,5.2,2,stripes]]){
            const part=new Mesh(rail,m);
            part.position.set(x,y,z);
            part.scale.set(w,h,d);
            side.add(part);
        }
        cage.add(side);
    }
    group.add(cage,pod);
    const gates={};
    for(const team of ['red','blue']){
        const gate=gates[team]=renderer.courseGate('extraction-'+team);
        gate.position.fromArray(box.route[team]);
        gate.scale.setScalar(GATE_RADIUS);
        gate.quaternion.setFromUnitVectors(axis,new Vector3().fromArray(box.route.origin).sub(gate.position).normalize());
        paintCourseGate(gate,team==='red'?0xff5842:0x48cbff,.68);
        renderer.scene.add(gate);
    }
    group.traverse(o=>o.raycast=()=>{});
    renderer.scene.add(group);
    return {group,cage,pod,gates};
}

export class FlightSignals {
    constructor(session){
        this.session=session;
        this.markers=[];
    }
    receive(event,controller){
        const {session:s}=this;
        if(event.type==='drift')return this.drift?.receive(event,controller);
        if(event.type==='box'){
            const who=controller.state.players.find(p=>p.id===event.ownerId);
            s.setOwnMonitorStatus([who?.name,t(actions[event.action])].filter(Boolean).join(' · '),1700);
            if(event.action==='score')s.audio.play('reward',.65);
        }else if(event.type==='support'){
            if(event.assist && event.wingId===controller.localId)s.setOwnMonitorStatus(t('ASSIST'),1800);
            if(event.save && event.ownerId===controller.localId)s.setOwnMonitorStatus(t('WINGMAN SAVED'),1800);
        }else if(event.type==='radio' && event.team===controller.localPilot()?.team){
            const pilots=controller.state.players;
            const sender=pilots.find(p=>p.id===event.ownerId);
            if (!sender) return;
            const focus=event.call==='mark' || event.call==='engage';
            const identified=!focus || s.ships.some(a=>a.id===event.targetId && a.identifiedByPlayer);
            const target=identified && pilots.find(p=>p.id===event.targetId);
            const helper=pilots.find(p=>p.id===event.helperId);
            const local=controller.localId;
            const self=event.ownerId===local;
            const pilot=target?.name;
            let message=t(calls[event.call]);
            if (event.call==='cover' && target) {
                message=event.targetId===local ? t('Watching your six.') : t('Covering {pilot}.',{pilot});
            } else if (event.call==='help' && helper) {
                message=t('{pilot}, watch my six!',{pilot:helper.name});
            } else if (focus && target) {
                message=t(event.call==='mark'?'Focus fire on {pilot}.':'Engaging {pilot}.',{pilot});
            }
            if (self) {
                s.setOwnMonitorStatus(t(calls[event.call]),1200);
                return;
            }
            // Keep two simultaneous conversations out of each other's way.
            const involved=[event.targetId,event.helperId,event.requesterId].includes(local);
            if (!involved && (this.assignment || !focus && (event.helperId || event.requesterId))) {
                s.ui.logCommsLine(sender.name,message,'ally');
                return;
            }
            s.ui.showPilotLine(sender.name,message,'ally',2300,false,'concord',sender.slot,sender.name,undefined,true,event.bot?'stock-wing':undefined);
            s.audio.playComms?.('steady');
        }
    }
    updateCalls(calls, me) {
        this.assignment = me && calls?.find(c=>c.to===me.id || c.from===me.id);
        this.teamMark = calls?.find(c=>c.target);
    }
    button(me,target) {
        const c = this.assignment;
        if (!c) return t(target?.hostile ? 'MARK' : 'ON ME');
        if (c.from===me.id || c.accepted) return t('BREAK OFF');
        return t(c.target ? 'ENGAGE' : 'COVER');
    }
    reply(me) {
        const c = this.assignment;
        return c && {from:c.from, at:c.at, cancel:c.from===me.id || c.accepted};
    }
    update(box,tick){
        this.box=box;
        this.unlocked=box && tick>=box.unlock;
        if(!box)return;
        const {group,cage,pod}=this.art??=recorder(this.session.renderer,box);
        group.visible=!box.carrier && box.unlock<=tick;
        group.position.fromArray(box.position);
        group.rotation.set(.24,tick*.004,tick*.003);
        cage.visible=box.sealed;
        pod.scale.setScalar(box.sealed?4:3);
    }
    point(i,position,label,color,radio=false,bearingOnly=false){
        const s=this.session,r=s.renderer,p=r.projectToScreen(position,SCREEN,true);
        let marker=this.markers[i];
        if(!marker){
            marker=document.createElement('div');
            marker.className='wing-bearing';
            marker.append(document.createElement('i'),document.createElement('b'));
            s.ui.root.append(marker);
            this.markers[i]=marker;
        }
        const w=r.viewportWidth,h=r.viewportHeight;
        let x=p.x-w/2,y=p.y-h/2;
        if(p.behind){x=-x;y=-y;if(Math.abs(x)+Math.abs(y)<1)y=-1;}
        // The Drift uses surveyed bearings. Keep rear and low bearings
        // inside the windscreen, above the dashboard and clear of touch keys.
        const scale=this.drift || radio
            ? Math.max(Math.abs(x)/(w*.345),Math.abs(y)/(h*(y>0 ? .065 : .23)),.001)
            : Math.max(Math.abs(x)/(w*.39),Math.abs(y)/(h*.29),.001);
        // A solid ring, console or salvage pod under the reticle is
        // already described on the right monitor. Keep the hardware clear.
        if(this.drift && !bearingOnly && !radio && !p.behind && Math.abs(x)<w*.035 && Math.abs(y)<h*.055
            && r.camera.position.distanceToSquared(POINT.fromArray(position))<280**2) {
            if(!marker.hidden)marker.hidden=true;
            return;
        }
        const edge=p.behind||scale>1;
        const invScale = edge ? scale : 1;
        marker.signalX=x/invScale;
        marker.signalY=y/invScale;
        if (!radio && !this.drift && marker.labelOffset!=null) {
            marker.labelOffset=marker._labelTop=undefined;
            marker.lastChild.style.left=marker.lastChild.style.top='';
        }
        if (this.drift || radio) {
            // Reserve the short strip above the drive key. Stack only the
            // most useful bearing when two signals fall on the same sightline.
            const px=marker.signalX, py=marker.signalY;
            const labelTop=py>h*.01?(radio?'-24px':'-22px'):'26px';
            if (marker._labelTop!==labelTop) {
                marker._labelTop=labelTop;
                marker.lastChild.style.top=labelTop;
            }
            for (let j=0;j<i;j++) {
                const earlier=this.markers[j];
                const closeX=Math.abs(earlier.signalX-px)<(this.drift?166:128);
                const closeY=Math.abs(earlier.signalY-py)<(this.drift?72:38);
                if (!earlier.hidden && closeX && closeY) {
                    if (!marker.hidden) marker.hidden=true;
                    return;
                }
            }
        }
        if (marker.hidden) marker.hidden=false;
        if (marker._edge!==edge) {
            marker._edge=edge;
            marker.classList.toggle('edge',edge);
        }
        if (marker._color!==color) {
            marker._color=color;
            marker.style.color=color;
        }
        const left=(50+100*x/invScale/w)+'%';
        if (marker._left!==left) {
            marker._left=left;
            marker.style.left=left;
        }
        const top=(50+100*y/invScale/h)+'%';
        if (marker._top!==top) {
            marker._top=top;
            marker.style.top=top;
        }
        const rot='rotate('+(edge?Math.atan2(y,x)+Math.PI/4:Math.PI/4)+'rad)';
        if (marker._rot!==rot) {
            marker._rot=rot;
            marker.firstChild.style.transform=rot;
        }
        const distance=Math.round(r.camera.position.distanceTo(POINT.fromArray(position)));
        const caption=bearingOnly?label:label+' · '+distance+(radio?' km':'');
        marker.classList.toggle('signal-only',bearingOnly);
        if (radio || this.drift) {
            // Keep the text beside the sight and inside the touch controls.
            // Use font metrics rather than forcing a layout read during flight.
            const half=7+caption.length*Math.max(10,Math.min(15,w*.013))*.33;
            const limit=Math.max(0,w*.5-half-(r.touchDevice?88:28));
            const gap=this.drift?Math.min(112,w*.104):54;
            const offset=Math.min(limit,Math.max(half+gap,Math.abs(marker.signalX)));
            // Keep a side while crossing the centre so small changes of aim
            // don't repeatedly flip the label across the gunsight.
            if (!marker.labelSide || Math.abs(marker.signalX)>36)
                marker.labelSide=marker.signalX<0?-1:1;
            const dx=Math.round(marker.labelSide*offset-marker.signalX);
            if (marker.labelOffset!==dx) {
                marker.labelOffset=dx;
                marker.lastChild.style.left='calc(50% + '+dx+'px)';
            }
        }
        if(marker._caption!==caption){
            marker._caption=caption;
            marker.lastChild.textContent=caption;
        }
    }
    bearing(me) {
        const c = this.assignment ?? this.teamMark;
        return c && (c.target ?? (c.from===me.id ? c.to : c.from));
    }
    // Reuse the standard friendly diamond. Only one callsign follows the
    // gunsight and a named radio bearing replaces its ordinary markers.
    decorateWing(model,me,ships) {
        const s=this.session, r=s.renderer, id=this.bearing(me);
        if (model.speaker && (model.speaker.id===id || model.speaker.id===this.teamMark?.from))
            model.speaker=undefined;
        const markers=model.missionMarkers;
        if (!markers) return;
        let nearest=(r.viewportHeight*.19)**2, named;
        for (let i=markers.length-1;i>=0;i--) {
            const m=markers[i];
            if (m.id===id || m.id===this.box?.carrier) {
                markers.splice(i,1);
                continue;
            }
            if (m.angle!=null || m.id===model.speaker?.id) continue;
            const ship=ships.get(m.id);
            if (!ship || ship.team!==me.team) continue;
            const d=(m.x-r.viewportWidth*.5)**2+(m.y-r.viewportHeight*.5)**2;
            if (d>=nearest) continue;
            const time=s.save.world.time;
            if (s.activeInstanceId && !(ship.sightUntil>time)) {
                ship.wingHidden=s.lineBlocked(r.camera.position,POINT.fromArray(ship.position),ship.id);
                ship.sightUntil=time+.12;
            }
            if (!ship.wingHidden) { nearest=d; named=m; }
        }
        if (named) named.callsign=shortName(ships.get(named.id).name);
    }
    display(me,shown){
        const {box,session:s}=this;
        let n=shown && this.drift ? this.drift.display(this) : 0;
        if(shown && this.unlocked && me){
            const ally=box.route[me.team],carrying=me.id===box.carrier;
            const carrier=s.ships.find(a=>a.id===box.carrier);
            const pos=carrying?ally:carrier?.position??box.position;
            const label=carrying?'EXTRACT':carrier?(carrier.team===me.team?'ESCORT':'INTERCEPT'):box.sealed?'SHOOT':'SCOOP';
            this.point(n++,pos,t(label),carrying?(me.team==='red'?'#ff8a66':'#62dcff'):'#ffda66');
        }
        const call = this.assignment ?? this.teamMark;

        if (shown && me && call) {
            const own=call.from===me.id;
            const helper=call.to===me.id;
            const id=this.bearing(me);
            const ship=s.ships.find(a=>a.id===id);
            // The target bracket and monitor already point at a locked mark.
            if (ship && id!==box?.carrier && !(call.target && call.target===me.targetId)) {
                const name=ship.identifiedByPlayer && ship.name ? shortName(ship.name) : '';
                const intent=call.intent??(call.target ? (helper && call.accepted ? 'ENGAGING' : 'FOCUS FIRE')
                    : own ? (call.accepted ? 'INBOUND' : 'CALLING')
                    : call.accepted ? 'COVERING' : 'COVER ME');
                const order=call.partLabel??t(intent);
                const label=intent==='COVERING' && name ? t('COVERING {pilot}',{pilot:name})
                    : name ? name+' · '+order : order;
                this.point(n++,ship.position,label,call.target?'#ffb16b':'#57ffcf',true);
            }
        }
        for(;n<this.markers.length;n++)if(!this.markers[n].hidden)this.markers[n].hidden=true;
    }
    dispose(){
        this.drift?.dispose();
        for(const marker of this.markers)marker.remove();
        if(this.art)for(const obj of [this.art.group,...Object.values(this.art.gates)]){
            obj.removeFromParent();
            this.session.renderer.disposeObject(obj);
        }
    }
}
const shortName=name=>name.length>11 ? name.slice(0,10)+'…' : name;
const POINT=new Vector3();
const SCREEN={};
