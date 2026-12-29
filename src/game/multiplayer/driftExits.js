import { Vector3 } from '../../../vendor/three.module.min.js';
import { DriftRim } from './driftRim.js';
import { GateCrossing, GATE_RADIUS } from './blackBox.js';
import { CONTACT_RANGE, CORE_SECONDS, GATE_CHARGE, GATE_WINDOW, RESTART_SECONDS, SLIP_CHARGE, SLIP_RADIUS,
    dist2, gateCommand, isSlip, remainingGateTime } from './driftRules.js';

const offset = new Vector3();
const contact = new Vector3();
export function setGates(layout, random) {
    // All three calls are independent. Rotate the last exit and reverse the
    // order so nobody can predict the last safe departure from a spawn.
    const first = Math.floor(random()*3), direction = random()<.5?1:2;
    return layout.gates.map((gate,i)=>({...gate,closesAt:[480,240,0][(first+i*direction)%3]}));
}

export class DriftExits {
    constructor(raid) {
        this.raid = raid;
        this.slots = new Map();
        this.crossings = new Map();
    }

    command(pilot,id,verb) {
        const {world,sector} = this.raid;
        const {actor,sortie} = pilot;
        const gate = sector.gates.find(g=>g.id===id) ?? this.slots.get(id);
        if (!gate || dist2(actor.position,gate.position)>CONTACT_RANGE**2
            || world.session.lineBlocked(offset.fromArray(gate.position),contact.fromArray(actor.position))) return;
        const action = gateCommand(gate,world.match.remainingSeconds,sortie.cargo);
        if (action!==verb) return;
        const {tick} = world;
        if (action==='restart') {
            gate.restart={by:actor.id,until:tick+RESTART_SECONDS*60};
            this.raid.noise('cut',gate.position,1950,actor.id);
        } else if (action==='burn') {
            sortie.cargo.splice(sortie.cargo.indexOf('core'),1);
            gate.cycle.burnt = true;
            gate.cycle.until = Math.max(tick,gate.cycle.until-CORE_SECONDS*60);
        } else if (action==='call' || action==='rush') {
            const rush = action==='rush';
            if (rush) sortie.cargo.splice(sortie.cargo.indexOf('core'),1);
            const fast=rush || gate.surge;
            gate.cycle = {until:tick+60*(GATE_CHARGE-(fast?CORE_SECONDS:0)),burnt:!!fast,open:false};
            gate.surge=undefined;
            // A short automatic handshake, followed by the pilot's previous
            // setting. An already live transponder stays live.
            if (actor.dark) {
                actor.dark=false;
                actor.raidHandshake=tick+3*60;
            }
            this.raid.surveys.get(actor.id)?.heard.add(id);
            this.raid.noise('call',gate.position,4000,actor.id,gate.id);
        } else if (action==='slip') {
            if (!sortie.intel.includes(id)) return;
            sortie.cargo.splice(sortie.cargo.indexOf('cipher'),1);
            gate.cycle={until:tick+60*SLIP_CHARGE,open:false};
            gate.owner=actor.id;
        } else return;
        this.raid.notify(actor.id,action,{gate:id});
        world.rosterDirty=true;
    }

    step() {
        const {world,sector} = this.raid;
        const {remainingSeconds} = world.match;
        for (const gate of this.all) {
            if (gate.closed) continue;
            const cycle=gate.cycle;
            if(gate.restart){
                const {by,until}=gate.restart;
                const pilot=world.match.players.get(by);
                const actor=pilot?.actor;
                if(!actor || !pilot.alive || dist2(actor.position,gate.position)>CONTACT_RANGE**2
                    || world.session.lineBlocked(offset.fromArray(gate.position),contact.fromArray(actor.position))){
                    gate.restart=undefined;
                    this.raid.notify(by,'interrupted');
                    world.rosterDirty=true;
                }else if(world.tick>=until && remainingGateTime(gate,remainingSeconds)>0){
                    gate.fault=gate.restart=undefined;
                    this.raid.director?.report('restarted',gate.id);
                    world.rosterDirty=true;
                }
            }
            if (remainingGateTime(gate,remainingSeconds)<=0) {
                gate.closed=true;
                gate.restart=gate.fault=gate.surge=undefined;
                gate.cycle=undefined;
                this.forget(gate);
                if(!isSlip(gate))this.raid.notify(null,'retire',{gate:gate.id});
                world.rosterDirty=true;
            } else if (cycle && world.tick>=cycle.until) {
                if (cycle.open) {
                    gate.cycle=undefined;
                    gate.owner=undefined;
                    this.forget(gate);
                } else {
                    cycle.open=true;
                    cycle.until=world.tick+60*GATE_WINDOW;
                }
                world.rosterDirty=true;
            }
        }
        if(!this.lastCall && remainingSeconds<=240){
            this.lastCall=true;
            this.raid.notify(null,'final',{gate:sector.gates.find(g=>!g.closesAt).id});
            world.rosterDirty=true;
        }
    }

    stage(slips) {
        this.slots=new Map(slips.map(s=>[s.id,{...s}]));
        this.all=[...this.raid.sector.gates,...this.slots.values()];
        this.rims=this.all.map(g=>new DriftRim(g));
    }

    forget(gate) {
        for(const entry of this.crossings.values())entry.delete(gate.id);
    }

    fly(actor,pilot) {
        const {world} = this.raid;
        let entries = this.crossings.get(actor.id);
        for (const gate of this.all) {
            if(!gate.cycle || gate.owner && gate.owner!==actor.id)continue;
            if(!entries)this.crossings.set(actor.id,entries=new Map());
            let crossing=entries.get(gate.id);
            if(!crossing)entries.set(gate.id,crossing=new GateCrossing());
            offset.fromArray(gate.position).sub(contact.fromArray(actor.position));
            if(isSlip(gate))offset.multiplyScalar(GATE_RADIUS/SLIP_RADIUS);
            const [x,y,z]=gate.axis;
            const side=x*offset.x+y*offset.y+z*offset.z;
            if(!crossing.sample(offset,side,gate.cycle.open))continue;
            pilot.sortie.outcome='extracted';
            pilot.sortie.exit=gate.id;
            pilot.alive=false;
            pilot.actor=null;
            world.inputs.delete(actor.id);
            world.bots.delete(actor.id);
            this.crossings.delete(actor.id);
            this.raid.notify(actor.id,'out',{gate:gate.id});
            world.rosterDirty=true;
            world.match.checkEvacuation();
            return;
        }
    }
}
