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
            const sender=controller.state.players.find(p=>p.id===event.ownerId);
            if(event.ownerId===controller.localId){s.setOwnMonitorStatus(t(calls[event.call]),1200);return;}
            if(event.call==='help')this.request=s.save.world.time+5;
            if(event.targetId!==controller.localId)this.mark={id:event.targetId,call:event.call,until:s.save.world.time+5};
            const line=event.bot && event.call==='cover'?'Watching your six.':calls[event.call];
            if (!sender) return;
            const target = controller.state.players.find(p=>p.id===event.targetId);
            const message = (event.call==='mark' || event.call==='engage') && target
                ? t(event.call==='mark'?'Focus fire on {pilot}.':'Engaging {pilot}.',{pilot:target.name}) : t(line);
            s.ui.showPilotLine(sender.name,message,'ally',2300,false,'concord',sender.slot,sender.name,undefined,true,event.bot?'stock-wing':undefined);
            s.audio.playComms?.('steady');
        }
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
    point(i,position,label,color){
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
        // The Drift always points to an exit. Keep rear and low bearings
        // inside the windscreen, above the dashboard and clear of touch keys.
        const scale=this.drift
            ? Math.max(Math.abs(x)/(w*.345),Math.abs(y)/(h*(y>0 ? .065 : .23)),.001)
            : Math.max(Math.abs(x)/(w*.39),Math.abs(y)/(h*.29),.001);
        const edge=p.behind||scale>1;
        const invScale = edge ? scale : 1;
        if (this.drift) {
            // Reserve the short strip above the drive key. Stack only the
            // most useful bearing when two signals fall on the same sightline.
            const px=x/invScale, py=y/invScale;
            marker.signalX=px;
            marker.signalY=py;
            const labelTop=py>h*.01?'-22px':'26px';
            if (marker._labelTop!==labelTop) {
                marker._labelTop=labelTop;
                marker.lastChild.style.top=labelTop;
            }
            for (let j=0;j<i;j++) {
                const earlier=this.markers[j];
                if (!earlier.hidden && Math.abs(earlier.signalX-px)<128 && Math.abs(earlier.signalY-py)<38) {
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
        const caption=label+' · '+distance;
        if(marker._caption!==caption){
            marker._caption=caption;
            marker.lastChild.textContent=caption;
        }
    }
    display(me,shown){
        const {box,session:s,mark}=this;
        let n=shown && this.drift ? this.drift.display(this) : 0;
        if(shown && this.unlocked && me){
            const ally=box.route[me.team],carrying=me.id===box.carrier;
            const carrier=s.ships.find(a=>a.id===box.carrier);
            const pos=carrying?ally:carrier?.position??box.position;
            const label=carrying?'EXTRACT':carrier?(carrier.team===me.team?'ESCORT':'INTERCEPT'):box.sealed?'SHOOT':'SCOOP';
            this.point(n++,pos,t(label),carrying?(me.team==='red'?'#ff8a66':'#62dcff'):'#ffda66');
        }
        if(shown && mark?.until>s.save.world.time){
            const ship=s.ships.find(a=>a.id===mark.id);
            if(ship && ship.id!==box?.carrier) {
                const intent = mark.call==='help' ? 'COVER ME' : mark.call==='cover' ? 'COVERING' : mark.call==='engage' ? 'ENGAGING' : 'FOCUS FIRE';
                this.point(n++,ship.position,t(intent),'#57ffcf');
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
const POINT=new Vector3();
const SCREEN={};
