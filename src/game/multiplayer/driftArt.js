// Everything a Drift pilot can work on, drawn from instanced batches. One
// batch covers a part for the whole sector, so ten sealed pallets cost the
// same three draws as one. Lamps, dissolve and progress travel as instance
// attributes and all solids share a single program.
import * as THREE from 'three';
import { hashString } from '../random.js';
import { compileScenePrograms, prepareLinkedPrograms } from '../renderWork.js';
import { createFieldMaterial, createFlareMaterial, createHardwareMaterial, lampLevel } from './driftArtKit.js';
import { buildModel, driftModel, modelReady, MODELS } from './driftArtModels.js';

export { GATE_APERTURE, HIT_RADIUS, SLIP_APERTURE } from './driftArtModels.js';
export { BAY_PLATE, BAY_SOLIDS, BAY_TRAVEL } from './driftBayShape.js';

const { damp, clamp, smoothstep } = THREE.MathUtils;
const LEVEL = { idle: .62, working: 1, open: 1, closed: .2 };
const FADE_IN = .5, FADE_OUT = .35, PREPARE_LIMIT = 4;
const Z = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0);
const local = new THREE.Matrix4(), world = new THREE.Matrix4(), pivoted = new THREE.Matrix4(), basis = new THREE.Matrix4();
const point = new THREE.Vector3(), size = new THREE.Vector3(), spin = new THREE.Quaternion(), turn = new THREE.Quaternion();
const right = new THREE.Vector3(), up = new THREE.Vector3(), euler = new THREE.Euler(0, 0, 0, 'ZYX'), hue = new THREE.Color();
const noPick = () => {};
const COLORS = new Map();
const colorOf = hex => COLORS.get(hex) ?? COLORS.set(hex, new THREE.Color(hex)).get(hex);

// One part of one model for every object that carries it.
class Batch {
    constructor(root, name, source, material, glow = false) {
        const geometry = this.geometry = new THREE.BufferGeometry();
        const add = (key, array, items) => geometry.setAttribute(key, new THREE.BufferAttribute(array, items));
        add('position', source.position, 3);
        if (glow) add('field', source.field, 3);
        else { add('normal', source.normal, 3); add('color', source.color, 3); add('skin', source.skin, 3); add('lamp', source.lamp, 4); }
        this.root = root; this.name = name; this.material = material; this.glow = glow;
        this.flares = source.flares;
        this.count = 0;
        this.reserve(4);
    }
    reserve(capacity) {
        const old = this.mesh;
        // Releasing the geometry drops the outgrown instance buffers too. The
        // next draw uploads the static ones again.
        if (old) { old.removeFromParent(); old.dispose(); this.geometry.dispose(); }
        const instanced = items => {
            const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * items), items);
            return attribute.setUsage(THREE.DynamicDrawUsage);
        };
        const { signal, status } = this.geometry.attributes;
        this.geometry.setAttribute('signal', instanced(4));
        this.geometry.setAttribute('status', instanced(4));
        const mesh = this.mesh = new THREE.InstancedMesh(this.geometry, this.material, capacity);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if (old) {
            mesh.instanceMatrix.array.set(old.instanceMatrix.array);
            this.geometry.attributes.signal.array.set(signal.array);
            this.geometry.attributes.status.array.set(status.array);
        }
        mesh.name = this.name;
        mesh.raycast = noPick;
        // The pool spans the sector. A culled batch would need a new bounding
        // volume every frame to save a handful of vertices.
        mesh.frustumCulled = false;
        mesh.matrixAutoUpdate = false;
        mesh.renderOrder = this.glow ? 2 : 0;
        mesh.visible = false;
        this.capacity = capacity;
        this.root.add(mesh);
    }
    add(matrix, view, reveal) {
        if (this.count === this.capacity) this.reserve(this.capacity * 2);
        const { signal, status } = this.geometry.attributes, i = this.count++, k = i * 4;
        matrix.toArray(this.mesh.instanceMatrix.array, i * 16);
        const a = signal.array, b = status.array, { ink } = view;
        a[k] = ink.r; a[k + 1] = ink.g; a[k + 2] = ink.b; a[k + 3] = reveal;
        b[k] = view.meter; b[k + 1] = view.live; b[k + 2] = view.phase; b[k + 3] = view.power;
    }
    flush() {
        const { mesh, count } = this;
        mesh.visible = count > 0;
        mesh.count = count;
        this.count = 0;
        if (!count) return;
        const { signal, status } = this.geometry.attributes;
        for (const attribute of [mesh.instanceMatrix, signal, status]) {
            attribute.clearUpdateRanges();
            attribute.addUpdateRange(0, count * attribute.itemSize);
            attribute.needsUpdate = true;
        }
    }
    dispose() {
        this.mesh.removeFromParent();
        this.mesh.dispose();
        this.geometry.dispose();
    }
}

class Flares {
    constructor(root) {
        this.root = root;
        this.material = createFlareMaterial();
        this.count = 0;
        this.reserve(256);
    }
    reserve(capacity) {
        const old = this.geometry, geometry = this.geometry = new THREE.InstancedBufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
        geometry.setIndex([0, 1, 2, 0, 2, 3]);
        for (const key of ['place', 'tint']) {
            const attribute = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
            if (old) attribute.array.set(old.attributes[key].array);
            geometry.setAttribute(key, attribute);
        }
        geometry.instanceCount = 0;
        this.capacity = capacity;
        old?.dispose();
        if (this.mesh) { this.mesh.geometry = geometry; return; }
        const mesh = this.mesh = new THREE.Mesh(geometry, this.material);
        mesh.name = 'Drift lamps';
        mesh.raycast = noPick;
        mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.visible = false;
        mesh.renderOrder = 3;
        this.root.add(mesh);
    }
    // `floor` is the least angular size, relative to a full navigation lamp.
    add(x, y, z, radius, r, g, b, floor) {
        if (this.count === this.capacity) this.reserve(this.capacity * 2);
        const { place, tint } = this.geometry.attributes, k = this.count++ * 4;
        place.array[k] = x; place.array[k + 1] = y; place.array[k + 2] = z; place.array[k + 3] = radius;
        tint.array[k] = r; tint.array[k + 1] = g; tint.array[k + 2] = b; tint.array[k + 3] = floor;
    }
    flush() {
        const { count, geometry } = this;
        this.mesh.visible = count > 0;
        geometry.instanceCount = count;
        this.count = 0;
        if (!count) return;
        for (const attribute of [geometry.attributes.place, geometry.attributes.tint]) {
            attribute.clearUpdateRanges();
            attribute.addUpdateRange(0, count * 4);
            attribute.needsUpdate = true;
        }
    }
    dispose() {
        this.mesh.removeFromParent();
        this.geometry.dispose();
        this.material.dispose();
    }
}

export class DriftArt {
    constructor(scene, models = MODELS) {
        this.models = models;
        this.root = new THREE.Group();
        this.root.name = 'Drift hardware';
        this.root.matrixAutoUpdate = false;
        const { material, skins } = createHardwareMaterial();
        this.material = material;
        this.skins = skins;
        this.field = createFieldMaterial();
        this.flares = new Flares(this.root);
        this.views = new Map();
        this.kinds = new Map();
        this.stamp = 0;
        // Bound once, so posing allocates nothing.
        this.put = (part, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, scale = 1, reveal = 1, pivot = 0, slide = 0) =>
            this.place(part, x, y, z, rx, ry, rz, scale, reveal, pivot, slide);
        this.spark = (x, y, z, radius, level) => {
            point.set(x, y, z).applyMatrix4(this.current.matrix);
            level *= this.current.reveal;
            this.flares.add(point.x, point.y, point.z, radius, level, level * .62, level * .22, .35);
        };
        scene.add(this.root);
    }

    // Build the models in slices and link the programs before anything shows.
    // `view` is the flight renderer (renderer, scene, camera and its HDR
    // target). Without this call the first update builds what it needs.
    async prepare(view, kinds = Object.keys(this.models)) {
        this.preparing = true;
        this.prepareUntil = performance.now() + PREPARE_LIMIT * 1000;
        const alive = () => !this.disposed && !view?.disposed && !view?.contextLost;
        try {
            for (const kind of kinds) {
                const steps = modelReady(kind) ? null : buildModel(kind, this.models[kind]);
                do {
                    await new Promise(resolve => setTimeout(resolve, 0));
                    if (!alive()) return false;
                } while (steps && !steps.next().done);
                this.kind(kind);
            }
            const { renderer, scene, camera } = view ?? {};
            if (!renderer?.compile || !renderer.getRenderTarget) return true;
            renderer.initTexture?.(this.skins);
            const target = view.bloomSceneTarget ?? view.pixelSceneTarget ?? null;
            const programs = compileScenePrograms(renderer, this.root, camera, target, scene);
            return await prepareLinkedPrograms(renderer, programs, { timeoutMs: PREPARE_LIMIT * 1000, shouldCancel: () => !alive() });
        } catch (error) {
            // The first visible draw can still link the programs.
            console.warn('Drift hardware could not be prepared', error);
            return false;
        } finally { this.preparing = false; }
    }

    kind(id) {
        let entry = this.kinds.get(id);
        if (entry) return entry;
        const spec = this.models[id];
        if (!spec) return null;
        const model = driftModel(id, spec), batches = {};
        for (const [name, source] of Object.entries(model.solids)) batches[name] = new Batch(this.root, id + ' ' + name, source, this.material);
        for (const [name, source] of Object.entries(model.fields)) batches[name] = new Batch(this.root, id + ' ' + name, source, this.field, true);
        entry = { spec, batches };
        this.kinds.set(id, entry);
        return entry;
    }

    update(objects, viewer, time) {
        if (this.disposed) return;
        const dt = this.time === undefined ? 0 : clamp(time - this.time, 0, .25);
        // A resync can move the clock either way. Settle instead of replaying.
        const jump = this.time === undefined || time < this.time || time - this.time > 2;
        this.time = time;
        if (this.preparing && performance.now() < this.prepareUntil) return;
        const stamp = ++this.stamp;
        for (let i = 0; i < objects.length; i++) {
            const object = objects[i];
            // A slow phone can outlast the limit. Show what is ready and leave
            // the rest to the preparation, one model per slice.
            const entry = this.kinds.get(object.kind) ?? (this.preparing ? null : this.kind(object.kind));
            if (!entry) continue;
            let view = this.views.get(object.id);
            if (!view || view.kind !== object.kind) this.views.set(object.id, view = this.discover(object, entry, viewer, time));
            view.stamp = stamp;
            this.follow(view, object, dt, jump);
        }
        for (const view of this.views.values()) {
            const seen = view.stamp === stamp;
            view.reveal = clamp(view.reveal + (seen ? dt / FADE_IN : -dt / FADE_OUT), 0, 1);
            if (!seen && (view.reveal <= 0 || jump)) { this.views.delete(view.id); continue; }
            this.pose(view, viewer, time);
        }
        for (const { batches } of this.kinds.values()) for (const name in batches) batches[name].flush();
        this.flares.flush();
    }

    discover(object, { spec, batches }, viewer, time) {
        const seed = hashString(object.id + object.kind) / 4294967296;
        const view = { id: object.id, kind: object.kind, spec, batches, seed: seed * Math.PI * 2, fresh: true, reveal: object.present ? 1 : 0,
            position: new THREE.Vector3(), base: new THREE.Quaternion(), axis: new THREE.Vector3(NaN), matrix: new THREE.Matrix4(),
            ink: new THREE.Color(), open: 0, work: 0, power: 0, level: 0, live: 0, meter: 0, progress: 0,
            phase: seed * 40, turn: seed * 20, time, lookYaw: 0, lookPitch: 0,
            released: spec === MODELS.pallet ? [Infinity, Infinity, Infinity, Infinity] : null };
        view.position.fromArray(object.position);
        if (!object.axis) {
            if (spec.face) {
                // A guarded door is worth finding. Turn it to the first pilot.
                point.subVectors(viewer, view.position);
                if (point.lengthSq() < 1) point.copy(Z);
                aim(view.base, point.normalize());
                // A little off square, so the drum shows its depth.
                view.base.multiply(turn.setFromEuler(euler.set(.2, seed < .5 ? -.42 : .42, 0)));
            } else {
                view.base.setFromAxisAngle(UP, view.seed);
                if (spec.list) view.base.multiply(turn.setFromEuler(euler.set(spec.list * .5, 0, spec.list * (seed < .5 ? -1 : 1))));
            }
        }
        return view;
    }

    // Ease towards the state the host reports.
    follow(view, object, dt, jump) {
        const { spec } = view, state = spec.ink[object.state] ? object.state : 'idle';
        const snap = view.fresh || jump, working = state === 'working', open = state === 'open';
        const progress = open ? 1 : clamp(object.progress ?? 0, 0, 1);
        view.position.fromArray(object.position);
        if (spec.exact || spec.track) this.orient(view, object, dt, snap);
        else if (object.axis && !(view.axis.x === object.axis[0] && view.axis.y === object.axis[1] && view.axis.z === object.axis[2])) {
            view.axis.fromArray(object.axis);
            point.copy(view.axis);
            if (point.lengthSq() < 1e-9) point.copy(Z);
            point.normalize();
            // Match the projected ring's own rotation, so the marks line up.
            if (spec.ring) view.base.setFromUnitVectors(Z, point);
            else aim(view.base, point);
        }
        const power = spec.powers?.[state] ?? (open ? 1 : working ? .75 : state === 'closed' ? 0 : spec.power);
        const ease = (value, target, rate) => snap ? target : Math.abs(target - value) < .0005 ? target : damp(value, target, rate, dt);
        view.open = snap ? +open : clamp(view.open + (open ? dt / 1.5 : -dt / 1.1), 0, 1);
        view.work = ease(view.work, +working, 4);
        view.power = ease(view.power, power, 3);
        // Moving cover has to be drawn where the host collides with it.
        view.progress = spec.exact ? progress : ease(view.progress, progress, 9);
        view.level = ease(view.level, spec.levels?.[state] ?? LEVEL[state], 5);
        hue.copy(colorOf(spec.ink[state]));
        if (snap) view.ink.copy(hue); else view.ink.lerp(hue, 1 - Math.exp(-6 * dt));
        // An idle meter keeps its first lamp lit.
        view.meter = Math.max(view.progress, .001);
        view.phase += dt * (1 + view.work * .9);
        const [slow, fast, steady] = spec.turn ?? [.4, 1.6, .6];
        view.turn += dt * (state === 'closed' ? 0 : open ? steady : slow + (fast - slow) * view.work);
        if (view.released) for (let i = 0; i < 4; i++) {
            const free = open || progress >= (i + 1) / 4 - .001;
            if (!free) view.released[i] = Infinity;
            else if (view.released[i] === Infinity) view.released[i] = snap ? -Infinity : this.time;
        }
        view.fresh = false;
    }

    // Mounted hardware brings its own X axis. A tracking gun swings to its bearing.
    orient(view, { axis, side }, dt, snap) {
        if (!axis) return;
        point.fromArray(axis);
        if (point.lengthSq() < 1e-9) return;
        point.normalize();
        if (side && view.spec.exact) {
            right.fromArray(side).addScaledVector(point, -right.dot(point)).normalize();
            view.base.setFromRotationMatrix(basis.makeBasis(right, up.crossVectors(point, right), point));
        } else {
            aim(turn, point);
            if (snap || !view.spec.track) view.base.copy(turn);
            else view.base.slerp(turn, 1 - Math.exp(-view.spec.track * dt));
        }
    }

    pose(view, viewer, time) {
        const { spec, seed } = view;
        view.time = time;
        turn.copy(view.base);
        if (spec.spin) {
            const rate = time * spec.spin;
            turn.multiply(spin.setFromEuler(euler.set(rate * .7 + seed, rate + seed * 2, rate * .4)));
        } else if (spec.wander) {
            const w = spec.wander;
            turn.multiply(spin.setFromEuler(euler.set(Math.sin(time * .17 + seed) * w, Math.sin(time * .11 + seed * 2) * w * 1.4, Math.sin(time * .14 + seed * 3) * w)));
        }
        view.matrix.compose(view.position, turn, size.setScalar(spec.scale ?? 1));
        if (spec.look) {
            // Aim the gimbal in the frame of its own mount.
            point.set(0, spec.look, 0).applyMatrix4(view.matrix).sub(viewer).negate().applyQuaternion(spin.copy(turn).invert());
            view.lookYaw = Math.atan2(point.x, point.z);
            view.lookPitch = clamp(Math.atan2(point.y, Math.hypot(point.x, point.z)), -.5, 1.2);
        }
        view.live = view.level;
        this.current = view;
        spec.pose(view, this.put, this.spark);
    }

    place(part, x, y, z, rx, ry, rz, scale, reveal, pivot, slide) {
        const view = this.current, batch = view.batches[part];
        reveal *= view.reveal;
        if (reveal <= .001) return;
        local.compose(point.set(x, y, z), spin.setFromEuler(euler.set(rx, ry, rz)), size.setScalar(scale));
        if (pivot) {
            // Rz, then a hinge at `pivot`, then travel along the curved track.
            local.makeRotationZ(rz).multiply(pivoted.makeTranslation(pivot, 0, 0)).multiply(pivoted.makeRotationY(ry))
                .multiply(pivoted.makeTranslation(-pivot, 0, 0)).multiply(pivoted.makeRotationZ(slide));
        }
        world.multiplyMatrices(view.matrix, local);
        batch.add(world, view, reveal);
        const { flares } = batch, { ink } = view, grow = scale * (view.spec.scale ?? 1);
        for (let i = 0; i < flares.length; i++) {
            const f = flares[i], level = lampLevel(f.kind, f.order, view.meter, view.live, view.phase, view.power) * reveal;
            if (level < .02) continue;
            point.set(f.x, f.y, f.z).applyMatrix4(world);
            const color = f.own ? f.color : null;
            this.flares.add(point.x, point.y, point.z, f.size * grow,
                (color ? color[0] : ink.r) * level, (color ? color[1] : ink.g) * level, (color ? color[2] : ink.b) * level,
                smoothstep(f.size, .2, 2.4));
        }
    }

    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        for (const { batches } of this.kinds.values()) for (const name in batches) batches[name].dispose();
        this.flares.dispose();
        this.kinds.clear();
        this.views.clear();
        this.material.dispose();
        this.field.dispose();
        this.skins.dispose();
        this.root.removeFromParent();
    }
}

// +Z along `axis` with the deck kept level where possible.
function aim(out, axis) {
    right.crossVectors(Math.abs(axis.y) > .97 ? SIDE : UP, axis).normalize();
    up.crossVectors(axis, right);
    return out.setFromRotationMatrix(basis.makeBasis(right, up, axis));
}
