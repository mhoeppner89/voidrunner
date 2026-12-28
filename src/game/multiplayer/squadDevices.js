// The devices pilots put into the field during a Squadron Run: flares, radar
// decoys, proximity charges and drones. The authority steps all of them. The
// ordered stream carries births, changes of phase and the moment something
// leaves its predicted path. Every view moves the same objects on its own
// display tick, so an undisturbed device costs nothing.
import { Quaternion, Vector3 } from 'three';
import { FlareSalvo, FLARE_LIFE } from '../countermeasures.js';
import { CHARGE_DRAG, CHARGE_FUSE_SECONDS, CHARGE_LIMIT } from '../tacticalDevices.js';
import { createDroneUnit, DRONE_TYPES } from '../droneData.js';
import { droneUnits } from '../npcDrones.js';
import { t } from '../i18n.js';

const STEP = 1 / 60, KEEP = Math.exp(-CHARGE_DRAG * STEP);
// Slot 0 is the decoy, the others are the charges.
const SLOTS = CHARGE_LIMIT + 1;
const DRIFT_LIMIT = .15, DRONE_LIMIT = .3, TURN_LIMIT = Math.cos(.1);
const EASE_TICKS = 5, SNAP_DISTANCE = 12;
const STILL = [0, 0, 0];
const REPAIRING = 1, ATTACHED = 2, SEAT = 1, TARGETABLE = 2;
const POSITION = 50, VELOCITY = 20, TURN = 100;

const point = new Vector3(), origin = new Vector3(), turn = new Quaternion(), facing = new Quaternion();
const fixed = v => Math.round(v * 100) / 100;
const triple = v => [fixed(v.x), fixed(v.y), fixed(v.z)];

// Where a canister is `ticks` after its last report. A decoy keeps its course.
// The drag on a charge follows the fixed steps of tickCharge.
function glide(out, rec, ticks) {
    let seconds = ticks * STEP;
    if (rec.slot) seconds = STEP * (1 - KEEP ** Math.min(ticks, rec.stop)) / (1 - KEEP);
    return out.copy(rec.start).addScaledVector(rec.motion, seconds);
}
function canister(row, tick) {
    const [owner, slot, serial, age, life, x, y, z, vx, vy, vz, trigger, armedTick, fuseTick] = row;
    const motion = new Vector3(vx, vy, vz), speed = motion.length();
    return { owner, slot, serial, age, life, trigger, armedTick, fuseTick, tick, start: new Vector3(x, y, z), motion,
        stop: speed > .5 ? Math.ceil(Math.log(.5 / speed) / Math.log(KEEP)) : 0 };
}

// Authority ----------------------------------------------------------------

export function squadDeviceHooks(session) {
    const { squad } = session, { events } = squad;
    const canisters = new Map(), drones = new Map(), lost = [];
    let serial = 0;

    // Results travel as catalogue keys. Each pilot reads their own language.
    squad.noteDevice = (id, note) => events.push({ type: 'device-note', id, ...note });
    session.noteDevice = note => squad.noteDevice('host', note);

    function writeCanisters(out, waking, tick) {
        const pilots = [[session, 'host']];
        for (const flight of session.squadFlights?.values() ?? []) pilots.push([flight, flight.ship.squadId]);
        for (const [flight, owner] of pilots) {
            const state = flight.tacticalDevices;
            if (!state) continue;
            for (let slot = 0; slot < SLOTS; slot++) {
                const d = slot ? state.charges[slot - 1] : state.decoy, key = owner + ':' + slot, rec = canisters.get(key);
                if (rec && (!d.live || rec.serial !== d.serial)) {
                    canisters.delete(key);
                    (out.end ??= []).push([owner, slot, rec.serial, d.serial === rec.serial && d.age >= d.life ? 1 : 0]);
                }
                if (!d.live) continue;
                const armed = slot > 0 && d.armed, fused = slot > 0 && d.fuse >= 0;
                if (!waking && rec?.serial === d.serial && armed === rec.armedTick >= 0 && fused === rec.fuseTick >= 0
                    && glide(point, rec, tick - rec.tick).distanceToSquared(d.point) < DRIFT_LIMIT ** 2) continue;
                const row = [owner, slot, d.serial, Math.round(d.age * 60), d.life, ...triple(d.point), ...triple(d.motion),
                    fixed(d.trigger ?? 0), armed ? tick - Math.round(d.armedAge * 60) : -1, fused ? tick - Math.round(d.fuse * 60) : -1];
                canisters.set(key, canister(row, tick));
                (out.put ??= []).push(row);
            }
        }
    }

    // A drone holds its place around its carrier, so its path is short and
    // slow in the frame of that hull, however hard the carrier manoeuvres.
    function writeDrones(out, waking, tick) {
        const units = droneUnits(session);
        for (const [id, rec] of drones) {
            const unit = units[id];
            if (unit === rec.unit && flying(unit)) continue;
            drones.delete(id);
            const destroyed = !(rec.unit.hull > 0) || rec.unit.state === 'destroyed';
            (out.off ??= []).push([rec.n, destroyed ? 1 : 0]);
            if (destroyed && rec.seat) lost.push([rec.owner, rec.name]);
        }
        for (const id in units) {
            const unit = units[id];
            if (!flying(unit)) continue;
            const ownerId = unit.ownerId ?? 'player';
            const carrier = ownerId === 'player' ? session.save.player : session.ships.find(ship => ship.id === ownerId && ship.hull > 0);
            const seat = squad.byShip.get(ownerId), owner = carrier ? seat?.id ?? ownerId : null;
            let rec = drones.get(id);
            const fresh = !rec;
            if (fresh) drones.set(id, rec = { n: ++serial, unit, seat: !!seat, name: unit.ownedUnit?.id ?? id, last: new Vector3(), start: new Vector3(), motion: new Vector3(), turn: new Quaternion() });
            const moved = fresh || rec.owner !== owner;
            rec.owner = owner;
            if (moved || waking) (out.defs ??= []).push([rec.n, owner, rec.name, unit.type, (rec.seat ? SEAT : 0) | (unit.targetable ? TARGETABLE : 0)]);

            point.fromArray(unit.position);
            if (unit.rotation) facing.fromArray(unit.rotation); else facing.identity();
            if (carrier) {
                turn.fromArray(carrier.rotation).invert();
                point.sub(origin.fromArray(carrier.position)).applyQuaternion(turn);
                facing.premultiply(turn);
            }
            const hull = Math.ceil(unit.hull), flags = (unit.repairing ? REPAIRING : 0) | (unit.repairAttached ? ATTACHED : 0);
            const since = tick - rec.tick;
            if (moved || waking || hull !== rec.hull || flags !== rec.flags
                || origin.copy(rec.start).addScaledVector(rec.motion, since * STEP).distanceToSquared(point) > DRONE_LIMIT ** 2
                || since >= 6 && Math.abs(facing.dot(rec.turn)) < TURN_LIMIT) {
                if (moved || tick <= rec.lastTick) {
                    rec.motion.fromArray(unit.velocity ?? STILL);
                    if (carrier) rec.motion.sub(origin.fromArray(carrier.velocity)).applyQuaternion(turn);
                } else rec.motion.subVectors(point, rec.last).divideScalar((tick - rec.lastTick) * STEP);
                const row = [rec.n, ...point.toArray().map(v => Math.round(v * POSITION)), ...rec.motion.toArray().map(v => Math.round(v * VELOCITY)),
                    ...facing.toArray().map(v => Math.round(v * TURN)), hull, flags];
                rec.tick = tick; rec.hull = hull; rec.flags = flags;
                readPose(rec, row);
                (out.pose ??= []).push(row);
            }
            rec.last.copy(point); rec.lastTick = tick;
        }
        if (waking && lost.length) out.lost = lost.slice();
    }

    squad.writeDevices = waking => {
        const { tick } = session, now = session.save.world.time, out = {};
        writeCanisters(out, waking, tick);
        writeDrones(out, waking, tick);
        for (const seat of squad.seats) {
            const { deviceReadyAt, deviceCooldown } = seat.save.player;
            if (!(deviceReadyAt > now) || !waking && seat.deviceReadyAt === deviceReadyAt) continue;
            seat.deviceReadyAt = deviceReadyAt;
            (out.ready ??= []).push([seat.id, tick + Math.round((deviceReadyAt - now) * 60), deviceCooldown]);
        }
        if (waking) out.full = true;
        if (Object.keys(out).length) events.push({ type: 'devices', tick, ...out });
    };
    return {
        showFlareSalvo(salvo, ship) {
            events.push({ type: 'flare', id: ship?.squadId ?? 'host', tick: session.tick,
                position: triple(salvo.origin), velocity: triple(salvo.drift), rotation: salvo.rotation.toArray().map(v => Math.round(v * 1000) / 1000) });
        }
    };
}
const flying = unit => unit?.hull > 0 && !!unit.position && unit.state !== 'stowed' && unit.state !== 'destroyed';
function readPose(rec, row) {
    rec.start.fromArray(row, 1).divideScalar(POSITION);
    rec.motion.fromArray(row, 4).divideScalar(VELOCITY);
    rec.turn.fromArray(row, 7).normalize();
}

// Views --------------------------------------------------------------------

const device = () => ({ live: false, serial: 0, age: 0, life: 0, armed: false, armedAge: 0, fuse: -1, trigger: 0,
    point: new Vector3(), previous: new Vector3(), motion: new Vector3() });

export class SquadDevices {
    states = new Map();
    canisters = new Map();
    drones = new Map();
    salvos = new Map();
    tick = -1;

    receive(flight, e) {
        switch (e.type) {
            case 'devices': this.update(flight, e); break;
            case 'flare': {
                const entry = this.salvos.get(e.id) ?? { salvo: new FlareSalvo() };
                entry.salvo.fire(e);
                entry.tick = e.tick;
                entry.shown = false;
                this.salvos.set(e.id, entry);
                break;
            }
            case 'device-note': {
                if (e.id !== flight.controller.localId) break;
                const { session } = flight, text = t(e.key, e.params);
                if (e.sound) session.audio?.playCockpit?.(e.sound);
                if (e.tone) session.setMonitorStatus(text, e.ms, e.tone);
                else session.setOwnMonitorStatus(text, e.ms, e.summary && t(e.summary, e.params));
                break;
            }
        }
    }

    // The instruments read the pilot's own set. The other sets are only drawn.
    state(flight, owner) {
        let state = this.states.get(owner);
        if (!state) {
            const { session } = flight;
            this.states.set(owner, state = { live: false, decoy: device(), charges: Array.from({ length: CHARGE_LIMIT }, device) });
            if (owner === flight.controller.localId) session.tacticalDevices = state;
            else (session.squadDevices ??= []).push(state);
        }
        return state;
    }

    update(flight, e) {
        const { session } = flight, player = session.save.player;
        const sound = (id, level, at) => session.playWorldSound?.(id, level, at.x, at.y, at.z);
        for (const [owner, slot, serial, expired] of e.end ?? []) {
            const key = owner + ':' + slot, rec = this.canisters.get(key);
            if (rec?.serial !== serial) continue;
            this.canisters.delete(key);
            glide(point, rec, e.tick - rec.tick);
            // A blast arrives as an effect of its own.
            if (expired) session.renderer.spawnImpact?.(point.toArray(), slot ? 0xffa04d : 0x8fe4f0, false);
            else if (!slot) sound('impact', .8, point);
        }
        if (e.full) {
            const live = new Set(e.put?.map(row => row[0] + ':' + row[1])), known = new Set(e.defs?.map(def => def[0]));
            for (const key of this.canisters.keys()) if (!live.has(key)) this.canisters.delete(key);
            for (const [n, rec] of this.drones) if (!known.has(n)) this.drop(flight, rec);
        }
        for (const row of e.put ?? []) {
            const rec = canister(row, e.tick), key = rec.owner + ':' + rec.slot, old = this.canisters.get(key);
            const same = old?.serial === rec.serial;
            this.canisters.set(key, rec);
            if (!same) {
                // A view that joins late finds the device already in place.
                if (rec.age > 30) continue;
                if (rec.slot) { sound('clank', .9, rec.start); sound('pneumatic', .8, rec.start); }
                else sound('flak-launch', .6, rec.start);
            } else if (rec.fuseTick >= 0 && old.fuseTick < 0) sound('ward-mine-alert', 1, rec.start);
            else if (rec.armedTick >= 0 && old.armedTick < 0) sound('signal-ping', .45, rec.start);
        }
        for (const [n, destroyed] of e.off ?? []) {
            const rec = this.drones.get(n);
            if (rec) this.drop(flight, rec, destroyed);
        }
        for (const def of e.defs ?? []) this.define(flight, def);
        for (const row of e.pose ?? []) {
            const rec = this.drones.get(row[0]);
            if (rec) (rec.queue ??= []).push({ tick: e.tick, row, owner: rec.next });
        }
        for (const [owner, name] of e.lost ?? []) if (owner === flight.controller.localId) lose(player.droneFleet?.unitsById[name]);
        for (const [id, ready, cooldown] of e.ready ?? []) if (id === flight.controller.localId) {
            player.deviceReadyAt = ready * STEP;
            player.deviceCooldown = cooldown;
        }
    }

    // Own drones live in the pilot's fleet, as in solo flight, so the bay
    // readout and the cockpit camera treat them alike.
    define(flight, [n, owner, name, type, flags]) {
        const { session } = flight, own = owner === flight.controller.localId;
        let rec = this.drones.get(n);
        if (!rec) {
            if (!DRONE_TYPES[type]) return;
            const fleet = own ? berth(session.save.player, name, type) : undefined;
            const id = flags & SEAT ? owner + '/' + name : name;
            const unit = fleet?.[name] ?? ((session.npcDroneUnits ??= Object.create(null))[id] = { id, type });
            rec = { n, id, unit, own, stock: unit === fleet?.[name], start: new Vector3(), motion: new Vector3(), turn: new Quaternion(),
                offset: new Vector3(), at: new Vector3(), facing: new Quaternion() };
            this.drones.set(n, rec);
        }
        rec.next = owner;
        rec.unit.targetable = !!(flags & TARGETABLE);
    }

    drop(flight, rec, destroyed) {
        const { session } = flight;
        this.drones.delete(rec.n);
        rec.unit.state = destroyed ? 'destroyed' : 'stowed';
        if (destroyed) {
            lose(rec.unit);
            if (rec.own) session.ui?.pushEvent?.(t('Drone lost.'), 'warning', 4000, t('DRONE LOST'));
        }
        if (!rec.stock) delete session.npcDroneUnits[rec.id];
    }

    // Repair drones that a pilot can lock.
    *targets(flight) {
        for (const { unit, owner, placed } of this.drones.values()) if (placed && unit.targetable && unit.hull > 0) {
            unit.hostile = !!flight.shipsById.get(owner)?.hostile;
            yield unit;
        }
    }

    sample(flight, tick) {
        const { session } = flight;
        for (const state of this.states.values()) state.live = state.decoy.live = false;
        for (const state of this.states.values()) for (const c of state.charges) c.live = false;
        for (const rec of this.canisters.values()) {
            const age = (rec.age + tick - rec.tick) * STEP;
            if (tick < rec.tick - rec.age || age >= rec.life) continue;
            const state = this.state(flight, rec.owner), d = rec.slot ? state.charges[rec.slot - 1] : state.decoy;
            state.live = d.live = true;
            d.serial = rec.serial; d.life = rec.life; d.trigger = rec.trigger;
            d.age = Math.max(0, age);
            d.previous.copy(glide(d.point, rec, Math.max(0, tick - rec.tick)));
            d.motion.copy(rec.motion);
            d.armed = rec.armedTick >= 0 && tick >= rec.armedTick;
            d.armedAge = d.armed ? (tick - rec.armedTick) * STEP : 0;
            d.fuse = rec.fuseTick >= 0 && tick >= rec.fuseTick ? Math.min(CHARGE_FUSE_SECONDS, (tick - rec.fuseTick) * STEP) : -1;
        }
        for (const [id, entry] of this.salvos) {
            const age = (tick - entry.tick) * STEP;
            if (age < 0) continue;
            entry.salvo.age = Math.min(FLARE_LIFE, age);
            if (!entry.shown && age < FLARE_LIFE) {
                entry.shown = true;
                session.renderer.showFlareSalvo?.(entry.salvo);
                if (id === flight.controller.localId) session.audio?.playCockpit?.('flare-dispense');
            }
        }
        const left = Math.exp(-Math.max(0, tick - this.tick) / EASE_TICKS);
        this.tick = tick;
        for (const rec of this.drones.values()) this.place(flight, rec, tick, left);
    }

    place(flight, rec, tick, left) {
        rec.offset.multiplyScalar(left);
        while (rec.queue?.length && (rec.queue[0].tick <= tick || !rec.row)) {
            const next = rec.queue.shift(), { unit } = rec;
            // Bend from the old path into the corrected one. Compare both at
            // the present tick, or a fast drone loses a frame at every report.
            rec.at.copy(rec.start).addScaledVector(rec.motion, (tick - rec.tick) * STEP).add(rec.offset);
            // An orphaned drone drifts on in open space without its carrier.
            if (rec.owner !== next.owner) rec.placed = false;
            rec.owner = next.owner;
            if (!rec.stock) unit.ownerId = rec.own ? 'player' : next.owner ?? undefined;
            rec.row = next.row;
            rec.tick = next.tick;
            readPose(rec, next.row);
            unit.hull = next.row[11];
            unit.repairing = !!(next.row[12] & REPAIRING);
            unit.repairAttached = !!(next.row[12] & ATTACHED);
            unit.thrust = Math.min(1, rec.motion.length() / 25);
            if (rec.placed) rec.offset.copy(rec.at).sub(point.copy(rec.start).addScaledVector(rec.motion, (tick - rec.tick) * STEP));
            if (!rec.placed || rec.offset.lengthSq() > SNAP_DISTANCE ** 2) rec.offset.set(0, 0, 0);
        }
        if (!rec.row || tick < rec.tick) return;
        const { unit, own } = rec, carrier = own ? flight.session.save.player : flight.shipsById.get(rec.owner);
        if (rec.owner !== null && !carrier) return;
        rec.at.copy(rec.start).addScaledVector(rec.motion, (tick - rec.tick) * STEP).add(rec.offset);
        if (rec.placed) rec.facing.slerp(rec.turn, 1 - left); else rec.facing.copy(rec.turn);
        point.copy(rec.at);
        facing.copy(rec.facing);
        if (carrier) {
            turn.fromArray(carrier.rotation);
            point.applyQuaternion(turn).add(origin.fromArray(carrier.position));
            facing.premultiply(turn);
        }
        point.toArray(unit.position ??= [0, 0, 0]);
        facing.toArray(unit.rotation ??= [0, 0, 0, 1]);
        const velocity = unit.velocity ??= [0, 0, 0];
        for (let i = 0; i < 3; i++) velocity[i] = carrier?.velocity?.[i] ?? rec.motion.getComponent(i);
        unit.state = 'escorting';
        rec.placed = true;
    }

    dispose(session) {
        for (const rec of this.drones.values()) if (!rec.stock) delete session.npcDroneUnits?.[rec.id];
        for (const list of [this.canisters, this.drones, this.salvos, this.states]) list.clear();
        session.tacticalDevices = session.squadDevices = undefined;
    }
}
// A multiplayer flight starts with empty bays. The first report of an own
// drone puts it into its bay, where the instruments count it.
function berth(player, id, type) {
    const units = player.droneFleet?.unitsById;
    if (!units || units[id]) return units;
    const bay = player.outfitting.loadouts[player.shipId].droneBays?.find(b => b.mode === type && b.unitIds.includes(null));
    if (bay) bay.unitIds[bay.unitIds.indexOf(null)] = id;
    units[id] = createDroneUnit(id, type);
    return units;
}
function lose(unit) {
    if (unit) { unit.hull = 0; unit.state = 'destroyed'; }
}
