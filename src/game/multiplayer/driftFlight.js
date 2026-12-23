import { Vector3 } from 'three';
import { t } from '../i18n.js';
import { paintCourseGate } from '../courseGates.js';
import { createLootVisual, createLootVisualResources, poseLoot } from '../lootVisuals.js';
import { GATE_RADIUS } from './blackBox.js';
import { cargoValue, CONTACT_RANGE, HOLD } from './drift.js';
import { DRIFT_CARGO } from './driftHangar.js';

const axis = new Vector3(0,0,1), tmp = new Vector3();
const messages = {power:'GATE CHARGING',burn:'CORE SPENT',open:'GATE OPEN',close:'GATE CLOSED',final:'LAST EXIT',out:'EXTRACTED'};
const ink = {common:'#ffdb83',uncommon:'#7bf6a7',rare:'#8fc6ff'};
export class DriftFlight {
    constructor(session) {
        this.session = session;
        this.crates = new Map();
        this.rings = new Map();
        this.position = new Vector3();
    }

    update(controller,tick,me) {
        const {sector} = controller.state;
        if (!sector || !me) return;
        const {renderer} = this.session;
        if (this.sector!==sector) {
            this.sector = sector;
            this.cargo = controller.localPilot().sortie.cargo;
            this.value = cargoValue(this.cargo);
            for (const [id,mesh] of this.crates) {
                if (sector.loot.some(l=>l.id===id)) continue;
                mesh.removeFromParent();
                this.crates.delete(id);
            }
            const resources = renderer.combatLootResources ??= createLootVisualResources();
            for (const {id,item,position} of sector.loot) {
                if (this.crates.has(id)) continue;
                const mesh = createLootVisual({id,position,container:'CargoM',prize:true,lootRarity:DRIFT_CARGO[item].rarity},resources);
                mesh.traverse(o=>o.raycast=()=>{});
                this.crates.set(id,mesh);
                renderer.scene.add(mesh);
            }
            for (const gate of sector.gates) {
                let mesh = this.rings.get(gate.id);
                if (!mesh) {
                    mesh = renderer.courseGate('drift-'+gate.id);
                    mesh.position.fromArray(gate.position);
                    mesh.scale.setScalar(GATE_RADIUS);
                    mesh.quaternion.setFromUnitVectors(axis,tmp.fromArray(gate.axis));
                    this.rings.set(gate.id,mesh);
                    renderer.scene.add(mesh);
                }
                const lit = gate.id===sector.active?.id;
                paintCourseGate(mesh,lit?(sector.active.open?0x45ff95:0xffae38):0x49bdff,lit ? 1 : sector.active ? .16 : .52);
            }
        }
        const {active,gates} = sector;
        const pos = this.position.fromArray(me.position);
        for (const mesh of this.crates.values()) poseLoot(mesh,tick/60);
        this.gate = active ? gates.find(g=>g.id===active.id) : gates.reduce((a,b)=>
            pos.distanceToSquared(tmp.fromArray(a.position))<pos.distanceToSquared(tmp.fromArray(b.position))?a:b);
        this.near = pos.distanceTo(tmp.fromArray(this.gate.position))<=CONTACT_RANGE;
        this.seconds = active?.final ? Math.ceil(controller.remainingSeconds) : active && Math.max(0,Math.ceil((active.until-tick)/60));
        const canBurn = active && !active.open && !active.burnt && this.cargo.includes('core');
        // Match the host's sight test. No ray is needed outside activation range.
        this.blocked = this.near && (!active || canBurn) && this.session.lineBlocked(tmp, pos);
        this.burn = this.near && !this.blocked && canBurn;
        let best = Infinity;
        const floor = this.cargo.length<HOLD ? 0 : Math.min(...this.cargo.map(id=>DRIFT_CARGO[id].price));
        this.pickup = null;
        for (const l of sector.loot) {
            const distance = pos.distanceToSquared(tmp.fromArray(l.position));
            if (distance>=best || DRIFT_CARGO[l.item].price<=floor) continue;
            this.pickup = l;
            best = distance;
        }
    }

    press(controller) {
        if (!this.gate || this.blocked) return;
        if (this.near && (!this.sector.active || this.burn)) controller.gate(this.gate.id,!!this.burn);
        else this.focus = !this.focus;
    }

    hud(model,time) {
        if (!this.gate) return;
        const {active} = this.sector;
        const id = this.gate.id;
        model.wingCall = this.blocked ? t('BLOCKED') : this.burn ? t('BURN CORE') : active ?
            (active.open?t('EXIT'):t('GATE'))+' '+id+' · '+this.seconds :
            this.near ? t('POWER {gate}',{gate:id}) : this.focus?t('SALVAGE'):t('FIND EXIT');
        if (this.blocked && !model.ownMonitorStatus) {
            model.ownMonitorStatus = model.ownMonitorSummary = t('MOVE INTO CLEAR SIGHT');
        }
        if (!model.ownMonitorStatus) {
            // Supply a compact caption so the cockpit doesn't replace the
            // entire clock and manifest with the generic alert-log prompt.
            model.ownMonitorStatus = time+' · '+this.cargo.length+'/'+HOLD+' · '+this.value+' cr';
            model.ownMonitorSummary = time+'  '+this.cargo.length+'/'+HOLD+'  '+this.value+'cr';
        } else if (model.ownMonitorStatus===this.notice) model.ownMonitorSummary=this.notice;
    }

    display(signals) {
        if (!this.gate) return 0;
        const {active,loot} = this.sector;
        const label = (active?.open?t('EXIT'):t('GATE'))+' '+this.gate.id+(active?' · '+this.seconds+'s':'');
        let n = 0;
        signals.point(n++,this.gate.position,label,!active?'#80dfff':active.open?'#62ffa7':'#ffc35c');
        if (this.focus || this.near && active) return n;
        const crate = this.pickup;
        if (crate) {
            const item = DRIFT_CARGO[crate.item];
            signals.point(n++,crate.position,t(item.name),ink[item.rarity]);
        }
        const box = loot.find(l=>l.item==='blackbox');
        if (!active && box && box!==crate && this.cargo.length<HOLD)
            signals.point(n++,box.position,t('Black Box'),'#b4acff');
        return n;
    }

    receive(event,controller) {
        const {session:s} = this;
        if (event.action==='take') {
            if (event.ownerId!==controller.localId) return;
            const item = DRIFT_CARGO[event.item];
            this.notice=t(item.name)+' · '+item.price+' cr';
            s.setOwnMonitorStatus(this.notice,1550);
            s.audio.play('reward',.45);
            return;
        }
        const pilot = controller.state.players.find(p=>p.id===event.ownerId);
        this.notice=[event.action==='out' && pilot?.name,t(messages[event.action]),event.gate].filter(Boolean).join(' · ');
        s.setOwnMonitorStatus(this.notice,2000);
        s.audio.play(event.action==='power'?'gateArm':event.action==='out'?'gateCross':'gateSwell',.5);
    }

    dispose() {
        for (const mesh of this.crates.values()) mesh.removeFromParent();
        for (const ring of this.rings.values()) {
            ring.removeFromParent();
            this.session.renderer.disposeObject(ring);
        }
    }
}
