import * as THREE from 'three';
import {STATION_WORKSITES} from './stationWorksites.generated.js';

// Working machinery on the station hulls: container cranes, automated freight
// carriers, flywheel plants, flood masts and hull repair crews. Dimensions are
// metres. The fitter places these footprints on the shipping meshes.
// Length, width, height. Repair sites give width, height and reach.
export const WORKSITE_SIZES = {
    loader: [[64, 19, 8], [48, 19, 8], [38, 11, 8]],
    yard: [[86, 28, 26], [58, 28, 26]],
    plant: [[34, 14, 9], [24, 12, 8], [11, 10, 8]],
    mast: [[4, 4, 17], [3, 3, 10]],
    patch: [[22, 14, 11]],
};

const steel = 0x536371, graphite = 0x293541, dark = 0x0d141b, bone = 0xd8d7c8, ochre = 0xe69339, copper = 0x9b5b3e;
const freight = [0x526f75, 0x985942, 0xa49a7a, 0x53625d];
const warm = 0xffdfae, cyan = 0x8fe6ff, amber = 0xff9a2e, green = 0x72f2a4;
// Glow is stored in one byte. The top bit makes a beacon out of the lamp.
const BEACON = 128;
export const MAX_RIGS = 40;
// Metres at a 55 degree lens and 1,080 lines. Smaller parts are near a pixel.
const TRIM_RANGE = 420, DETAIL_RANGE = 1150, WORK_RANGE = 3600, POOL_RANGE = 2600;

const clamp = THREE.MathUtils.clamp;
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// Progress through one leg of a work cycle.
const leg = (t, from, to) => ease((t - from) / (to - from));
const mix = THREE.MathUtils.lerp;

const drum = sides => new THREE.CylinderGeometry(.5, .5, 1, sides);
const solids = {box: new THREE.BoxGeometry(), drum: drum(12), pipe: drum(6)};

// Collects rigid parts. Rig 0 is bolted to the station. The others get a
// position, heading and size every frame from the site's work cycle.
class Kit {
    parts = [];
    pools = [];
    part(rig, x, y, z, w, h, d, color, {glow = 0, beacon = false, rx = 0, ry = 0, rz = 0, solid = 'box'} = {}) {
        this.parts.push({rig, position: [x, y, z], size: [w, h, d], turn: [rx, ry, rz], color, solid,
            glow: Math.min(127, Math.round(glow * 16)) + (beacon ? BEACON : 0)});
    }
    lamp(rig, x, y, z, w, h, d, color = warm, glow = 3.2) { this.part(rig, x, y, z, w, h, d, color, {glow}); }
    beacon(rig, x, y, z, s = .42) { this.part(rig, x, y, z, s, s, s, amber, {glow: 5, beacon: true}); }
    pool(x, y, z, w, d, color, wall = false) { this.pools.push({position: [x, y, z], size: [w, d], color, wall}); }
    hazard(rig, x, y, z, length, h, d, along = 'x') {
        const n = Math.max(3, Math.round(length / 1.3));
        for (let i = 0; i < n; i++) {
            const at = (i + .5) / n * length - length / 2, step = length / n;
            this.part(rig, along === 'x' ? x + at : x, y, along === 'x' ? z : z + at,
                along === 'x' ? step : d, h, along === 'x' ? d : step, i % 2 ? graphite : ochre);
        }
    }
}

function container(kit, rig, x, y, z, length, height, width, color) {
    kit.part(rig, x, y + height / 2, z, length - .3, height - .35, width - .22, color);
    for (const side of [-1, 1]) {
        for (const top of [0, 1]) {
            kit.part(rig, x, y + (top ? height - .16 : .16), z + side * (width / 2 - .13), length, .32, .26, graphite);
            kit.part(rig, x + side * (length / 2 - .13), y + (top ? height - .16 : .16), z, .26, .32, width, graphite);
        }
        for (const end of [-1, 1]) kit.part(rig, x + side * (length / 2 - .14), y + height / 2, z + end * (width / 2 - .14), .28, height, .28, steel);
        const ribs = Math.round(length / 2.4);
        for (let i = 1; i < ribs; i++) kit.part(rig, x - length / 2 + i * length / ribs, y + height / 2, z + side * (width / 2 - .08), .3, height - .7, .16, color);
        kit.part(rig, x + side * (length / 2 - .06), y + height * .46, z + .5, .12, height - 1.1, .1, bone);
    }
    kit.part(rig, x + length * .27, y + height * .66, z + width / 2 - .06, length * .2, height * .2, .16, bone);
}

const drift = [0, 0, 0, 1];
const spin = {x: a => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)], y: a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)],
    z: a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)]};

// Rail-mounted container crane. The same boxes travel between two stacks, so
// the yard fills at one end and empties at the other before it turns around.
function yard(kit, rig, [length, , ], phase) {
    const tier = 4.1, deck = .35, rows = [-6.5, 0, 6.5], raised = 14.3;
    const slots = length > 70 ? [length / 2 - 8, length / 2 - 21.5] : [length / 2 - 8];
    for (const side of [-1, 1]) {
        kit.part(0, 0, .2, side * 12, length, .4, .62, steel);
        kit.part(0, 0, .47, side * 12, length, .16, .22, bone);
        for (let x = -length / 2 + 1.5; x < length / 2; x += 5.2) kit.part(0, x, .09, side * 12, .7, .18, 1.9, graphite);
        for (const end of [-1, 1]) {
            kit.part(0, end * (length / 2 - .7), .9, side * 12, 1.2, 1.7, 1.3, graphite);
            kit.hazard(0, end * (length / 2 - 1.4), 1.1, side * 12, 1.4, .8, .2, 'z');
        }
        kit.part(0, 0, .05, side * 9.9, length - 6, .07, .22, ochre);
    }
    // The feed cable lies in its own open trough beside the rail.
    kit.part(0, 0, .16, -13.4, length - 3, .3, .55, graphite);
    kit.part(0, 0, .3, -13.4, length - 4, .1, .2, copper);
    kit.part(0, 0, 1.25, -13.35, 2.2, 2.4, 1, bone);
    kit.lamp(0, 0, 2.1, -12.82, 1.2, .24, .1, green, 2);
    const at = (end, slot, row, level) => [end * slots[slot], deck + level * tier, rows[row]];
    let shade = 1;
    for (const end of [-1, 1]) for (let s = 0; s < slots.length; s++) for (let r = 0; r < 3; r++) {
        const [x, y, z] = at(end, s, r, 0);
        kit.part(0, x, .17, z, 12.6, .34, 4.5, graphite);
        container(kit, 0, x, y, z, 12.2, 4, 4, freight[(shade += 3) % 4 ^ (r & 1)]);
        if (s && end > 0 && r !== 1) container(kit, 0, x, y + tier, z, 12.2, 4, 4, freight[shade % 3]);
    }
    const jobs = [{from: at(-1, 0, 0, 1), to: at(1, 0, 2, 1)}, {from: at(-1, 0, 2, 1), to: at(1, 0, 0, 1)},
        {from: at(-1, 0, 1, 1), to: at(1, 0, 1, 1)}];
    if (slots[1]) jobs.push({from: at(-1, 1, 1, 1), to: at(1, 1, 1, 1)});
    const bridge = rig(), trolley = rig(), hoist = rig(), boxes = jobs.map(() => rig());
    boxes.forEach((b, i) => container(kit, b, 0, 0, 0, 12.2, 4, 4, freight[(i + 1) % 4]));
    for (const side of [-1, 1]) {
        kit.part(bridge, 0, 1.55, side * 12, 11, 1.25, 1.25, ochre);
        for (const end of [-1, 1]) {
            for (const wheel of [-1.1, 1.1]) kit.part(bridge, end * 3.9 + wheel, .98, side * 12, .95, .5, .95, graphite, {solid: 'pipe', rx: Math.PI / 2});
            kit.hazard(bridge, end * 5.6, 1.5, side * 12, 1.2, .9, .16, 'z');
            kit.part(bridge, end * 3.4, 9.6, side * 12, .95, 15.6, .95, ochre);
            kit.part(bridge, end * 3.4, 9.6, side * 11.48, .5, 14.6, .12, graphite);
            kit.beacon(bridge, end * 3.4, 20.3, side * 12.4);
        }
        // Lattice between the legs, a ladder and the drive cabinet.
        for (let i = 0; i < 4; i++) {
            kit.part(bridge, 0, 4.2 + i * 3.6, side * 12, 7.2, .28, .28, steel);
            kit.part(bridge, 0, 6 + i * 3.6, side * 12, 7.7, .26, .26, steel, {rz: (i % 2 ? 1 : -1) * .49});
        }
        kit.part(bridge, side * 1.9, 18.1, 0, 1.05, 2, 25.8, ochre);
        kit.part(bridge, side * 1.9, 19.2, 0, .34, .24, 25.8, steel);
        kit.part(bridge, side * 1.32, 18.1, 0, .12, 1.1, 24.6, graphite);
        for (let i = -4; i <= 4; i++) kit.part(bridge, side * 2.5, 18.1, i * 2.7, .18, 1.9, .3, graphite);
        // Four hooded lamps under each girder.
        for (const z of [-7.4, -2.6, 2.6, 7.4]) {
            kit.part(bridge, side * 2.5, 16.95, z, 1.2, .4, 1.5, graphite);
            kit.lamp(bridge, side * 2.5, 16.72, z, .95, .1, 1.2, warm, 5);
        }
        kit.part(bridge, 0, 18.1, side * 12.6, 3.7, 1.4, .7, steel);
    }
    for (let i = 0; i < 12; i++) kit.part(bridge, -4.15, 3.1 + i * 1.2, 11.4, .1, .1, .8, bone);
    for (const z of [11, 11.8]) kit.part(bridge, -4.15, 9.6, z, .12, 14.4, .12, bone);
    kit.part(bridge, 3.7, 4.1, 12.9, 2.2, 2.6, 1.1, bone);
    // Driver's cabin below the girder.
    kit.part(bridge, 3.9, 15.3, 9, 2.4, 2.5, 2.9, bone);
    kit.part(bridge, 4.1, 15.1, 7.5, 2, 1.4, .12, cyan, {glow: 1});
    kit.part(bridge, 5.15, 15.1, 9, .12, 1.4, 2.4, cyan, {glow: 1});
    kit.part(bridge, 3.6, 16.9, 9, .7, .8, .7, graphite);

    kit.part(trolley, 0, 19.75, 0, 5.4, .8, 3.7, graphite);
    for (const side of [-1, 1]) {
        kit.part(trolley, side * 1.95, 20.7, 0, 1.2, 1.3, 2.7, bone);
        kit.part(trolley, 0, 20.4, side * 1.45, 2.6, .9, .8, ochre);
        for (const end of [-1, 1]) kit.part(trolley, side * 1.9, 19.45, end * 1.45, .4, .44, .7, steel);
    }
    // A rigid mast steadies the box. It rises through the trolley when hoisting.
    kit.part(hoist, 0, 5.7, 0, .8, 10.6, .8, bone);
    for (let i = 0; i < 7; i++) kit.part(hoist, .43, 1.4 + i * 1.4, 0, .1, .3, .5, graphite);
    kit.part(hoist, 0, .43, 0, 8.6, .5, 1.1, ochre);
    for (const side of [-1, 1]) {
        kit.part(hoist, side * 5.1, .38, 0, 1.1, .6, 4.2, ochre);
        kit.hazard(hoist, side * 5.7, .42, 0, 3.8, .46, .1, 'z');
        kit.lamp(hoist, side * 3, .1, .72, .5, .14, .22, green, 3);
        for (const end of [-1, 1]) kit.part(hoist, side * 5.7, .1, end * 1.7, .42, .5, .42, graphite);
    }
    for (const side of [-1, 1]) kit.pool(side * slots[0], .14, 0, 33, 30, warm);
    kit.pool(0, .16, 0, 34, 31, warm);

    const time = 33, n = jobs.length;
    return (t, set) => {
        const step = (t + phase * 7) / time, job = Math.floor(step) % (2 * n), u = step - Math.floor(step);
        const plan = k => k < n ? jobs[k] : {from: jobs[2 * n - 1 - k].to, to: jobs[2 * n - 1 - k].from};
        const last = plan((job + 2 * n - 1) % (2 * n)).to, {from, to} = plan(job);
        const reach = leg(u, 0, .24), carry = leg(u, .5, .76);
        const x = mix(mix(last[0], from[0], reach), to[0], carry), z = mix(mix(last[2], from[2], reach), to[2], carry);
        const lift = Math.max(leg(u, .24, .35) * (1 - leg(u, .4, .5)), leg(u, .76, .87) * (1 - leg(u, .91, 1)));
        const y = mix(raised, from[1] + 4, lift);
        set(bridge, x, 0, 0, drift);
        set(trolley, x, 0, z, drift);
        set(hoist, x, y, z, drift);
        const moving = job < n ? job : 2 * n - 1 - job;
        for (let i = 0; i < n; i++) {
            if (i === moving && u >= .38 && u < .89) set(boxes[i], x, y - 4, z, drift);
            else {
                const stowed = i === moving ? (u < .38 ? from : to) : (job < n ? i < job : i < 2 * n - 1 - job) ? jobs[i].to : jobs[i].from;
                set(boxes[i], ...stowed, drift);
            }
        }
    };
}

// Driverless carriers run between two pressurised freight locks. Each trip
// brings a different box back, handed over on rollers at the same height.
function loader(kit, rig, [length, width], phase) {
    const lanes = width > 15 ? [-4.6, 4.6] : [0], house = width - 1.2, face = length / 2 - 8.6, bed = 1.55, stop = face - 4.9;
    for (const side of [-1, 1]) {
        const x = side * (length / 2 - 4.4);
        kit.part(0, x, .25, 0, 8.8, .5, house + .8, graphite);
        kit.part(0, x, 3.4, 0, 8.4, 6, house, steel);
        kit.part(0, x, 6.55, 0, 7.4, .5, house - 1, bone);
        kit.part(0, x + side * .4, 7.1, 0, 3.2, .8, house * .5, graphite);
        for (const end of [-1, 1]) {
            kit.part(0, x, 3.3, end * house / 2, 7.4, 5.2, .3, bone);
            kit.part(0, x, 2.2, end * (house / 2 + .16), 1.5, 2.9, .14, graphite);
            kit.lamp(0, x, 4, end * (house / 2 + .2), 1.5, .22, .14, warm, 3);
            kit.part(0, x + side * 2.7, 3.6, end * (house / 2 + .32), .42, 6, .42, copper, {solid: 'pipe'});
            kit.beacon(0, side * (face + .5), 7.05, end * (house / 2 - .6));
        }
        for (const z of lanes) {
            // Lock surround, dark throat, status lamp and roller table.
            kit.part(0, side * (face + .1), 3.2, z, .5, 4.7, 5.4, bone);
            kit.part(0, side * (face - .18), 3.05, z, .1, 3.75, 4.2, dark);
            kit.lamp(0, side * (face - .22), 5.24, z, .16, .24, 4.4, warm, 4.5);
            for (const end of [-1, 1]) {
                kit.part(0, side * (face - .2), 3.1, z + end * 2.4, .16, 3.8, .3, ochre);
                kit.lamp(0, side * (face - .3), 3.9, z + end * 2.4, .1, .7, .16, side > 0 ? green : cyan, 3);
            }
            kit.part(0, side * (face - .35), .75, z, .55, 1.3, 3.4, graphite);
            kit.part(0, side * (face - .35), bed - .12, z, .34, 3.3, .34, bone, {solid: 'pipe', rx: Math.PI / 2});
            kit.hazard(0, side * (face - .66), .5, z, 3.4, .7, .1, 'z');
        }
    }
    const run = 2 * face - 1.5;
    for (const z of lanes) {
        kit.part(0, 0, .06, z, run, .1, .26, steel);
        for (const side of [-1, 1]) {
            kit.part(0, 0, .05, z + side * 2.35, run, .08, .14, ochre);
            for (let x = -run / 2 + 3; x < run / 2; x += 9) kit.lamp(0, x, .14, z + side * 2.8, .5, .2, .26, warm, 1.8);
        }
        for (let x = -run / 2 + 1.5; x < run / 2; x += 4) kit.part(0, x, .045, z, .5, .07, 3.8, graphite);
    }
    const cars = lanes.map((z, lane) => {
        const car = rig(), out = rig(), back = rig();
        kit.part(car, 0, .92, 0, 8.6, .75, 3.3, ochre);
        kit.part(car, 0, 1.36, 0, 6.6, .2, 3.1, graphite);
        for (let i = -3; i <= 3; i++) kit.part(car, i * .95, 1.42, 0, .22, 2.8, .22, bone, {solid: 'pipe', rx: Math.PI / 2});
        for (const end of [-1, 1]) {
            kit.part(car, end * 3.85, 1.55, 0, .9, .62, 3.1, bone);
            kit.hazard(car, end * 4.34, .92, 0, 3, .5, .1, 'z');
            for (const side of [-1, 1]) {
                for (const wheel of [-1, 1]) kit.part(car, end * 2.75 + wheel * .62, .5, side * 1.4, .92, .5, .92, graphite, {solid: 'pipe', rx: Math.PI / 2});
                kit.lamp(car, end * 4.38, 1.55, side * 1.05, .12, .3, .5, warm, 5);
                kit.part(car, end * 3.6, 2.1, side * 1.45, .14, .9, .14, steel);
            }
        }
        kit.beacon(car, 3.85, 2.05, 0, .4);
        container(kit, out, 0, 0, 0, 6, 3, 3, freight[(lane * 2 + 1) % 4]);
        container(kit, back, 0, 0, 0, 6, 3, 3, freight[(lane * 2 + 2) % 4]);
        return {car, out, back, z, shift: phase + lane * .46};
    });
    kit.pool(0, .12, 0, length * 1.1, width * 1.7, 0xb89c74);
    const inside = length / 2 - 4.4, cycle = 26 + run * .42;
    return (t, set) => {
        for (const {car, out, back, z, shift} of cars) {
            const u = (t / cycle + shift) % 1;
            const x = mix(-stop, stop, leg(u, .12, .43) - leg(u, .62, .93));
            set(car, x, 0, z, drift);
            const first = u < .12 ? mix(-inside, -stop, leg(u, .02, .1)) : u < .43 ? x : mix(stop, inside, leg(u, .44, .51));
            const second = u < .54 ? inside : u < .62 ? mix(inside, stop, leg(u, .54, .61)) : u < .93 ? x : mix(-stop, -inside, leg(u, .93, .99));
            set(out, first, bed, z, drift);
            set(back, second, bed, z, drift);
        }
    };
}

// Flywheel storage and a rotary ore separator: machinery that has to turn.
function plant(kit, rig, [length, width], phase) {
    const wheels = length < 20 ? [0] : length > 30 ? [-length / 2 + 5.2, -length / 2 + 14.8] : [-length / 2 + 5.2];
    kit.part(0, 0, .3, 0, length, .6, width, graphite);
    kit.part(0, 0, .64, 0, length - 1.2, .1, width - 1.2, steel);
    for (const side of [-1, 1]) {
        kit.hazard(0, 0, .74, side * (width / 2 - .2), length, .12, .3);
        // Rail and stanchions around the skid.
        for (let i = 0; i <= 8; i++) kit.part(0, (i / 8 - .5) * (length - 1), 1.35, side * (width / 2 - .5), .1, 1.3, .1, bone);
        kit.part(0, 0, 1.95, side * (width / 2 - .5), length - .9, .1, .1, bone);
        kit.part(0, 0, 1.4, side * (width / 2 - .5), length - .9, .07, .07, bone);
    }
    const turning = [];
    for (const x of wheels) {
        const wheel = rig();
        kit.part(0, x, 1.5, 0, 3.4, 1.8, 3.4, steel, {solid: 'drum'});
        kit.part(0, x, 3.05, 0, 1.6, 1.6, 1.6, graphite, {solid: 'drum'});
        for (let i = 0; i < 4; i++) {
            const a = (i + .5) * Math.PI / 2, c = Math.sin(a), s = Math.cos(a);
            kit.part(0, x + c * 5, 3.3, s * 5, .5, 5.4, .5, ochre);
            kit.part(0, x + c * 2.6, 5.9, s * 2.6, .4, .42, 5.2, ochre, {ry: a});
        }
        kit.part(0, x, 5.95, 0, 1.9, .7, 1.9, graphite, {solid: 'drum'});
        kit.beacon(0, x, 6.55, 0);
        for (let i = 0; i < 16; i++) {
            const a = i * Math.PI / 8;
            kit.part(wheel, Math.sin(a) * 3.75, 0, Math.cos(a) * 3.75, 1.62, 1.25, .95, i % 4 ? steel : bone, {ry: a});
            if (i % 4 === 0) kit.part(wheel, Math.sin(a) * 3.76, .68, Math.cos(a) * 3.76, .9, .16, .6, ochre, {ry: a});
        }
        for (let i = 0; i < 4; i++) kit.part(wheel, 0, 0, 0, .5, .55, 7, copper, {ry: i * Math.PI / 4});
        kit.part(wheel, 0, 0, 0, 1.7, 1.5, 1.7, bone, {solid: 'drum'});
        turning.push({rig: wheel, x, y: 4.35, z: 0, turn: spin.y, speed: .85 + turning.length * .13});
    }
    const run = (t, set) => {
        for (const {rig: r, x: px, y, z, turn, speed} of turning) set(r, px, y, z, turn((t * speed + phase) % (Math.PI * 2)));
    };
    kit.pool(0, .72, 0, length * 1.12, width * 1.7, warm);
    // The smallest decks only have room for a single flywheel.
    if (length < 20) return run;
    const barrel = rig(), x = length / 2 - 6.4, span = 9.4, r = width > 13 ? 2.35 : 2.05;
    for (const end of [-1, 1]) {
        kit.part(0, x + end * 3.4, 1.15, 0, 1.3, .9, r * 1.9, ochre);
        for (const side of [-1, 1]) kit.part(0, x + end * 3.4, 1.75, side * r * .72, 1.1, .9, .9, graphite, {solid: 'pipe', rx: Math.PI / 2});
        kit.part(0, x + end * (span / 2 + .7), 1.9 + r * .5, 0, 1, 2.4 + r, r * 1.5, steel);
        kit.part(barrel, end * 3.4, 0, 0, r * 2.14, .7, r * 2.14, bone, {solid: 'drum', rz: Math.PI / 2});
        kit.part(barrel, end * (span / 2 - .1), 0, 0, r * 1.5, .5, r * 1.5, graphite, {solid: 'drum', rz: Math.PI / 2});
    }
    kit.part(barrel, 0, 0, 0, r * 1.92, span - .6, r * 1.92, copper, {solid: 'drum', rz: Math.PI / 2});
    for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        kit.part(barrel, 0, Math.cos(a) * r * .97, Math.sin(a) * r * .97, 5.6, .22, .42, i % 4 ? graphite : ochre, {rx: a});
    }
    turning.push({rig: barrel, x, y: 1.95 + r, z: 0, turn: spin.x, speed: .62});
    // Motor, cabinet and the pipe run that joins the two machines.
    kit.part(0, x, 1.6, -width / 2 + 1.7, 3, 1.7, 1.6, bone);
    kit.part(0, x + 2.4, 1.6, -width / 2 + 1.7, 1.2, 1.7, 1.2, graphite, {solid: 'pipe', rz: Math.PI / 2});
    kit.lamp(0, x - .5, 2, -width / 2 + .86, 1.5, .5, .08, green, 1.7);
    const start = wheels.at(-1) + 4.6;
    for (const z of [width / 2 - 1.5, width / 2 - 2.2]) kit.part(0, (start + x) / 2, 1.2, z, .46, x - start + 6, .46, copper, {solid: 'pipe', rz: Math.PI / 2});
    // Two hooded work lamps on short masts.
    for (const [lx, side] of [[start - .2, -1], [length / 2 - 1.1, 1]]) {
        kit.part(0, lx, 3.8, side * (width / 2 - 1), .3, 6.4, .3, steel);
        kit.part(0, lx, 7.1, side * (width / 2 - 1.5), 1.7, .4, 1.5, graphite, {rx: side * .4});
        kit.lamp(0, lx, 6.88, side * (width / 2 - 1.6), 1.4, .1, 1.1, warm, 5.5);
    }
    return run;
}

function mast(kit, rig, [foot, , height], phase, reach) {
    const tall = height > 12;
    kit.part(0, 0, .35, 0, foot - .4, .7, foot - .4, graphite);
    kit.hazard(0, 0, .78, foot / 2 - .35, foot - .5, .16, .24);
    const top = height - 2;
    for (const x of [-1, 1]) for (const z of [-1, 1]) kit.part(0, x * .55, top / 2 + .5, z * .55, .2, top, .2, bone);
    for (let y = 1.6, i = 0; y < top - .8; y += 2.4, i++) {
        for (const side of [-1, 1]) {
            kit.part(0, 0, y + 1.1, side * .55, 2.4, .12, .12, steel, {rz: i % 2 ? 1.15 : -1.15});
            kit.part(0, side * .55, y + 1.1, 0, .12, .12, 2.4, steel, {rx: i % 2 ? 1.15 : -1.15});
        }
        kit.part(0, 0, y, 0, 1.3, .12, 1.3, steel);
    }
    kit.part(0, 0, 1.6, -foot / 2 + .5, 1.1, 1.8, .7, ochre);
    kit.lamp(0, 0, 1.9, -foot / 2 + .12, .5, .3, .06, green, 2);
    kit.part(0, 0, top + .5, 0, 2, .3, 1.8, graphite);
    // The panels tilt to the berth, whatever its distance from the mast.
    const tilt = Math.atan2(top, reach || 30), wide = tall ? 5 : 3.2, y = top + 1;
    kit.part(0, 0, y, .7, wide + .6, .3, .3, steel);
    for (const row of tall ? [-.62, .62] : [0]) for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * wide / 3.6;
        const s = Math.sin(tilt), c = Math.cos(tilt);
        kit.part(0, x, y + row * c, .95 + row * s, wide / 4.3, 1.02, .5, graphite, {rx: tilt});
        kit.part(0, x, y + row * c - .28 * s, .95 + row * s + .28 * c, wide / 5.2, .8, .06, warm, {glow: 7, rx: tilt});
    }
    kit.beacon(0, 0, height - .25, -.4, .4);
    return undefined;
}

function repairDrone(kit, drone) {
    kit.part(drone, 0, 0, 0, 2.3, 1.15, 2, bone);
    kit.part(drone, 0, .62, .1, 1.5, .3, 1.4, ochre);
    kit.part(drone, 0, -.1, 1.15, 1.5, .8, .5, graphite);
    kit.lamp(drone, 0, .12, -1.03, 1.3, .3, .1, cyan, 5);
    for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
            kit.part(drone, side * 1.55, end * .58, .35, 1.1, .2, .26, steel);
            kit.part(drone, side * 2.15, end * .62, .35, .78, .72, .78, graphite, {solid: 'pipe'});
        }
        kit.part(drone, side * .8, -.35, -1.2, .24, .24, 1.1, ochre);
        kit.part(drone, side * .8, -.35, -1.72, .5, .5, .2, graphite);
        kit.part(drone, side * 1.17, .1, 0, .08, .5, 1.3, ochre);
    }
    kit.beacon(drone, .8, .84, .6, .28);
}

// One drone brings hull plates from a wall rack. The second follows with the
// welder. After the last plate they strip the bay again for the next refit.
function patch(kit, rig, _size, phase) {
    const bays = [-1.9, 3, 7.9], rack = -7.6, seat = .95;
    kit.part(0, 3, 0, .12, 15.2, 9.4, .2, dark);
    for (const x of [-4.45, .55, 5.45, 10.45]) {
        kit.part(0, x, 0, .5, .42, 9.6, .7, steel);
        kit.part(0, x, 0, .88, .16, 9.4, .1, bone);
    }
    for (const y of [-1, 1]) {
        kit.part(0, 3, y * 4.8, .5, 15.4, .45, .8, steel);
        kit.hazard(0, 3, y * 5.2, .35, 15.6, .34, .4);
        kit.part(0, 3, y * 5.85, 1, 13, .3, .9, graphite, {rx: -y * .6});
        kit.part(0, 3, y * 5.68, 1.2, 12.4, .16, .5, warm, {glow: 4.5, rx: -y * .6});
    }
    // Conduits and valve gear are visible while a plate is out.
    for (const x of bays) {
        for (let i = -1; i <= 1; i++) kit.part(0, x + i * 1.1, 0, .42, .3, 9, .3, i ? copper : bone, {solid: 'pipe'});
        kit.part(0, x, 1.5, .5, .3, 3.6, .3, copper, {solid: 'pipe', rz: Math.PI / 2});
        kit.part(0, x + .3, -1.8, .5, 1.6, 1.1, .45, graphite);
        kit.lamp(0, x + .3, -1.8, .75, 1, .2, .06, amber, 3);
        kit.lamp(0, x - 1.1, 2.7, .6, .34, .5, .1, cyan, 3);
    }
    kit.part(0, rack, 0, .25, 4.6, 9, .5, graphite);
    for (const y of [-3.9, 3.9]) {
        kit.part(0, rack, y, 1.25, 4.5, .4, 2.1, ochre);
        for (const side of [-1, 1]) kit.part(0, rack + side * 1.9, y - Math.sign(y) * .4, 1.3, .2, .8, 1.9, steel);
    }
    kit.part(0, rack, 5.4, .8, 3, 1.4, 1.2, bone);
    kit.beacon(0, rack, 6.3, .8);
    kit.pool(2, 0, .3, 25, 19, 0xffeed2, true);

    const plates = bays.map(() => rig()), hauler = rig(), welder = rig(), sparks = Array.from({length: 7}, () => rig());
    for (const p of plates) {
        kit.part(p, 0, 0, 0, 4.4, 8.9, .24, bone);
        kit.part(p, 0, 0, .15, 3.7, 3.4, .1, steel);
        kit.part(p, 0, 3.2, .15, 3.4, .5, .1, ochre);
        for (const x of [-1, 1]) for (const y of [-1, 1]) kit.part(p, x * 1.85, y * 4.1, .16, .34, .34, .14, graphite);
    }
    repairDrone(kit, hauler);
    repairDrone(kit, welder);
    kit.part(welder, 0, -.35, -1.86, 2.4, .2, .2, bone);
    const arc = rig();
    kit.part(arc, 0, 0, 0, .5, .5, .5, 0xbfefff, {glow: 7.9});
    for (const s of sparks) kit.part(s, 0, 0, 0, .16, .16, .55, 0xffd9a0, {glow: 7});

    const time = 30, n = 3, stored = i => [rack, 0, .75 + .45 * (n - 1 - i)], fitted = i => [bays[i], 0, seat];
    const hold = 1.95, clear = 5.6, waiting = 9.4;
    // The welder closes the plate behind the hauler. On the way back it frees
    // the next one. Both seams lie on the side away from the other drone.
    const seam = [undefined, [0, 1], [1, 1], [1, -1], [0, -1], undefined];
    const post = job => seam[job] ? bays[seam[job][0]] + seam[job][1] * 1.1 : 3;
    const plan = k => k < n ? {i: k, from: stored(k), to: fitted(k)} : {i: 2 * n - 1 - k, from: fitted(2 * n - 1 - k), to: stored(2 * n - 1 - k)};
    const jobs = Array.from({length: 2 * n}, (_, k) => plan(k));
    return (t, set) => {
        const step = (t + phase * 5) / time, job = Math.floor(step) % (2 * n), u = step - Math.floor(step);
        const earlier = (job + 2 * n - 1) % (2 * n), {i: held, from, to} = jobs[job], start = jobs[earlier].to[0];
        const reach = leg(u, .01, .14), carry = leg(u, .56, .72);
        const x = mix(mix(start, from[0], reach), to[0], carry);
        const depth = Math.max(leg(u, .14, .22) * (1 - leg(u, .25, .33)), leg(u, .72, .81) * (1 - leg(u, .85, .94)));
        const z = mix(clear, (u < .5 ? from : to)[2] + hold, depth), y = Math.sin(t * .9 + phase) * .1 * (1 - depth);
        const bank = spin.z((reach * (1 - reach) * Math.sign(from[0] - start) + carry * (1 - carry) * Math.sign(to[0] - from[0])) * -.35);
        set(hauler, x, y, z, bank);
        for (let i = 0; i < n; i++) {
            if (i === held && u >= .235 && u < .83) set(plates[i], x, y, z - hold, bank);
            else set(plates[i], ...(i === held ? (u < .5 ? from : to) : i < held ? fitted(i) : stored(i)), drift);
        }
        // It backs out over the hauler's lane before the next plate comes by.
        const work = seam[job], near = work ? leg(u, .14, .22) * (1 - leg(u, .48, .55)) : 0;
        const wx = mix(post(earlier), post(job), leg(u, 0, .13)), run = clamp((u - .22) / .26, 0, 1);
        const wy = work ? -3.7 * Math.sin(run * Math.PI * 2) : 0;
        set(welder, wx, wy + .35, mix(waiting, 3.2, near), spin.z(Math.sin(t * .7 + phase) * .02));
        const strike = work && run > 0 && run < 1 && Math.sin(t * 1.3) > -.7, ax = wx + (work?.[1] ?? 1) * 1.1;
        set(arc, ax, wy, seat + .3, drift, strike ? .55 + .45 * Math.abs(Math.sin(t * 47)) : 0);
        sparks.forEach((s, i) => {
            const count = t * 1.9 + i * .1429, age = count % 1, a = i * 2.4 + Math.floor(count) * 1.7;
            set(s, ax + Math.cos(a) * age * 1.8, wy + Math.sin(a) * age * 1.8, seat + .4 + age * 1.7, spin.y(a), strike ? 1 - age : 0);
        });
    };
}

// A single inspector works along the top of a parked hull, stopping to look.
function inspector(kit, rig, box, phase) {
    const drone = rig(), size = box.getSize(new THREE.Vector3());
    repairDrone(kit, drone);
    kit.part(drone, 0, -.8, -.5, 1.1, .5, 1.1, graphite);
    kit.lamp(drone, 0, -1.08, -.5, .8, .1, .8, warm, 6);
    const w = size.x * .32, l = size.z * .38, h = size.y + 3.2;
    const stops = [[-w, -l], [-w, 0], [-w, l], [w, l], [w, 0], [w, -l]];
    return (t, set) => {
        const step = t / 7 + phase, k = Math.floor(step) % 6, move = leg(step - Math.floor(step), .55, 1);
        const [ax, az] = stops[k], [bx, bz] = stops[(k + 1) % 6];
        set(drone, mix(ax, bx, move), h + Math.sin(t * 1.1) * .15, mix(az, bz, move), spin.y(Math.sin(t * .35 + phase) * .5));
    };
}
const builders = {yard, loader, plant, mast, patch};

function workMaterial(uniforms) {
    const material = new THREE.MeshStandardMaterial({color: 0xffffff, vertexColors: true, roughness: .64, metalness: .24});
    material.name = 'station works';
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = `attribute vec2 work;
            uniform vec4 workPose[${MAX_RIGS}], workTurn[${MAX_RIGS}];
            varying float vWorkGlow;
            vec3 workRotate(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
            ` + shader.vertexShader
            .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
                int workRig = int(work.x + 0.5);
                objectNormal = workRotate(workTurn[workRig], objectNormal);
                vWorkGlow = work.y;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                transformed = workRotate(workTurn[workRig], transformed * workPose[workRig].w) + workPose[workRig].xyz;`);
        shader.fragmentShader = `uniform float workTime;
            varying float vWorkGlow;
            ` + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
                float workLamp = vWorkGlow;
                if (workLamp > 127.5) workLamp = (workLamp - 128.0) * (0.12 + smoothstep(0.7, 0.98, sin(workTime * 3.4)));
                // The kit stands in its own work lights, also inside a dark hall.
                float workUp = 0.5 + 0.5 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
                totalEmissiveRadiance += diffuseColor.rgb * (workLamp / 16.0 + vec3(0.36, 0.32, 0.26) * workUp);`);
    };
    material.customProgramCacheKey = () => 'station-works';
    return material;
}

// Light the deck itself. Alpha amplifies what is already drawn, so panel lines
// and paint stay visible, and the colour adds the warm spill that a nearly
// black deck still scatters. No lamps join the scene. A direct 8-bit target
// clamps the gain and keeps the spill.
function poolMaterial() {
    const material = new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false});
    material.name = 'station work light';
    material.onBeforeCompile = shader => {
        shader.vertexShader = 'attribute vec3 spot; varying vec3 vSpot;\n' + shader.vertexShader
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = spot;');
        shader.fragmentShader = 'varying vec3 vSpot;\n' + shader.fragmentShader
            .replace('#include <opaque_fragment>', `float spotFall = max(0.0, 1.0 - dot(vSpot.xy, vSpot.xy));
                spotFall *= spotFall;
                outgoingLight *= spotFall;
                #include <opaque_fragment>
                gl_FragColor.a = 1.0 + vSpot.z * spotFall;`);
    };
    material.customProgramCacheKey = () => 'station-work-light';
    return material;
}

// Parked hulls stand under the same lamps. This keeps the existing program
// count: berth materials already compile apart from the ones in flight.
const lit = new WeakSet();
export function floodlight(material) {
    if (!material?.isMeshStandardMaterial || lit.has(material)) return;
    lit.add(material);
    const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = function (shader, renderer) {
        compile.call(this, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            float berthUp = 0.5 + 0.5 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            totalEmissiveRadiance += diffuseColor.rgb * vec3(0.92, 0.82, 0.66) * (0.12 + berthUp * berthUp);`);
    };
    material.customProgramCacheKey = () => key + '/berth-light';
    material.needsUpdate = true;
}

const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), point = new THREE.Vector3(), scale = new THREE.Vector3();
const euler = new THREE.Euler(), normalMatrix = new THREE.Matrix3(), tint = new THREE.Color();
const solidArea = part => Math.max(...part.size);

function buildCluster(sites, pools, unit) {
    const root = new THREE.Group(), kits = [];
    let rigs = 1;
    for (const site of sites) {
        const kit = new Kit(), frame = new THREE.Matrix4().makeRotationY(site.yaw).setPosition(...site.position);
        const animate = site.build(kit, () => rigs++);
        kits.push({kit, frame, animate, open: site.open, wall: site.kind === 'patch', yaw: new THREE.Quaternion().setFromRotationMatrix(frame), position: site.position});
    }
    // Large silhouettes come first. Distance only shortens the draw range.
    const parts = kits.flatMap(({kit, frame, wall}) => kit.parts.map(part => ({part, frame, wall})))
        .sort((a, b) => solidArea(b.part) - solidArea(a.part));
    let count = 0, faces = 0;
    for (const {part} of parts) { count += solids[part.solid].attributes.position.count; faces += solids[part.solid].index.count; }
    const positions = new Float32Array(count * 3), normals = new Int8Array(count * 4), colors = new Uint8Array(count * 4), work = new Uint8Array(count * 2);
    const index = new (count > 65535 ? Uint32Array : Uint16Array)(faces);
    let v = 0, f = 0, coarse = 0, medium = 0;
    for (const {part, frame, wall} of parts) {
        const {attributes, index: triangles} = solids[part.solid];
        matrix.compose(point.fromArray(part.position), turn.setFromEuler(euler.set(...part.turn)), scale.fromArray(part.size));
        if (!part.rig) matrix.premultiply(frame);
        normalMatrix.getNormalMatrix(matrix);
        tint.setHex(part.color);
        // Nobody sees the underside of a box that stands on the deck.
        const seated = !wall && !part.rig && part.solid === 'box' && !part.turn.some(Boolean) && part.position[1] - part.size[1] / 2 < 1;
        for (let i = 0; i < triangles.count; i++) if (!seated || i < 18 || i > 23) index[f++] = v + triangles.getX(i);
        for (let i = 0; i < attributes.position.count; i++, v++) {
            point.fromBufferAttribute(attributes.position, i).applyMatrix4(matrix);
            // Rigid parts stay in metres. Their pose carries the station unit.
            if (!part.rig) point.multiplyScalar(unit);
            point.toArray(positions, v * 3);
            point.fromBufferAttribute(attributes.normal, i).applyMatrix3(normalMatrix).normalize().multiplyScalar(127);
            normals.set([Math.round(point.x), Math.round(point.y), Math.round(point.z)], v * 4);
            colors.set([Math.round(tint.r * 255), Math.round(tint.g * 255), Math.round(tint.b * 255), 255], v * 4);
            work[v * 2] = part.rig; work[v * 2 + 1] = part.glow;
        }
        if (solidArea(part) >= 1) medium = f;
        if (solidArea(part) > 4.2) coarse = f;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 4, true));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4, true));
    geometry.setAttribute('work', new THREE.BufferAttribute(work, 2));
    geometry.setIndex(new THREE.BufferAttribute(index.subarray(0, f), 1));
    // The bounds cover every position in the work cycle, not the rest pose.
    const bounds = new THREE.Box3();
    for (const site of sites) bounds.union(new THREE.Box3().setFromCenterAndSize(point.fromArray(site.position), scale.setScalar(site.reach * 2)));
    bounds.min.multiplyScalar(unit); bounds.max.multiplyScalar(unit);
    geometry.boundingBox = bounds;
    geometry.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());

    const pose = new Float32Array(MAX_RIGS * 4), heading = new Float32Array(MAX_RIGS * 4), clock = {value: 0};
    for (let i = 0; i < MAX_RIGS; i++) heading[i * 4 + 3] = 1;
    pose[3] = 1;
    const mesh = new THREE.Mesh(geometry, workMaterial({workPose: {value: pose}, workTurn: {value: heading}, workTime: clock}));
    mesh.name = 'Station works';
    mesh.raycast = () => {};
    root.add(mesh);
    let current;
    const set = (i, x, y, z, q, size = 1) => {
        const {yaw, position} = current;
        point.set(x, y, z).applyQuaternion(yaw);
        pose[i * 4] = (point.x + position[0]) * unit;
        pose[i * 4 + 1] = (point.y + position[1]) * unit;
        pose[i * 4 + 2] = (point.z + position[2]) * unit;
        pose[i * 4 + 3] = size * unit;
        turn.fromArray(q).premultiply(yaw).toArray(heading, i * 4);
    };
    const cluster = {root, mesh, rigs, coarse, medium, count: f, pose, heading, sites, pools: undefined,
        animate(time) {
            if (time === cluster.time) return;
            cluster.time = time;
            clock.value = time;
            for (current of kits) current.animate?.(time, set);
        }};

    const quads = [...kits.flatMap(({kit, frame, open}) => kit.pools.map(p => ({...p, frame, open}))), ...pools];
    if (quads.length) {
        const corners = [], spots = [], shades = [], order = [];
        for (const {position, size, color, wall, frame, open} of quads) {
            const first = spots.length / 3;
            for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
                point.set(position[0] + a * size[0] / 2, position[1] + (wall ? b * size[1] / 2 : 0), position[2] - (wall ? 0 : b * size[1] / 2));
                if (frame) point.applyMatrix4(frame);
                corners.push(...point.multiplyScalar(unit).toArray());
                spots.push(a, b, open ? .4 : 2.2);
                tint.setHex(color).multiplyScalar(open ? .02 : .055);
                shades.push(tint.r, tint.g, tint.b);
            }
            order.push(first, first + 1, first + 2, first, first + 2, first + 3);
        }
        const light = new THREE.BufferGeometry();
        light.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
        light.setAttribute('spot', new THREE.Float32BufferAttribute(spots, 3));
        light.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
        light.setIndex(order);
        light.computeBoundingSphere();
        cluster.pools = new THREE.Mesh(light, poolMaterial());
        cluster.pools.name = 'Station work light';
        cluster.pools.raycast = () => {};
        root.add(cluster.pools);
    }
    return cluster;
}

// Metres to the nearest machine, scaled for the lens and the real pixel count.
// A phone drops small fittings sooner. The station film draws the same model
// at a fraction of its size.
const eye = new THREE.Vector3(), inverse = new THREE.Matrix4();
export function worksDistance(cluster, camera, unit, renderer) {
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(cluster.mesh.matrixWorld).invert()).divideScalar(unit);
    let nearest = Infinity;
    for (const {position, reach} of cluster.sites)
        nearest = Math.min(nearest, Math.hypot(eye.x - position[0], eye.y - position[1], eye.z - position[2]) - reach);
    const pixels = renderer ? renderer.getRenderTarget()?.height ?? renderer.domElement.height : 1080;
    return Math.max(0, nearest) * 1.92 / camera.projectionMatrix.elements[5] * 1080 / clamp(pixels, 400, 1080);
}

export function addStationWorksites(station, id, phase = 0) {
    // Some layouts serve ports of very different sizes. The larger ones have
    // room for more machinery at the same true scale.
    const large = STATION_WORKSITES[id + '/large'];
    const plan = large && station.scale.x > large.metres - .01 ? large : STATION_WORKSITES[id];
    if (!plan) return;
    // Kits keep their real size at every port that shares the layout.
    const unit = 1 / station.scale.x, metres = station.scale.x;
    const sites = plan.sites.map(([kind, x, y, z, yaw, length, width, height, extra], i) => {
        const size = [length, width, height];
        return {kind, open: kind !== 'mast' && extra === 1, position: [x * metres, y * metres, z * metres], yaw: yaw * Math.PI / 180, rigs: {yard: 7, loader: 6, plant: 3, mast: 0, patch: 13}[kind],
            reach: Math.hypot(length, width, height) * .62 + 3, build: (kit, rig) => builders[kind](kit, rig, size, (phase + i * 1.37) % 6, extra)};
    });
    const dock = station.getObjectByName('station-docked-ships');
    if (dock) {
        station.updateMatrixWorld(true);
        const inverse = station.matrixWorld.clone().invert();
        for (const ship of dock.children) {
            const berth = ship.userData.stationBerth;
            if (!ship.userData.stationOccupant || berth?.moored) continue;
            const box = new THREE.Box3(), part = new THREE.Box3();
            ship.traverse(node => {
                for (const material of [node.material ?? []].flat()) floodlight(material);
                if (!node.isMesh) return;
                if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
                box.union(part.copy(node.geometry.boundingBox).applyMatrix4(matrix.multiplyMatrices(inverse, node.matrixWorld)));
            });
            if (berth?.capital || box.isEmpty()) continue;
            box.min.multiplyScalar(metres); box.max.multiplyScalar(metres);
            const middle = box.getCenter(new THREE.Vector3());
            sites.push({kind: 'inspector', position: [middle.x, box.min.y, middle.z], yaw: 0, rigs: 1,
                reach: box.getSize(point).length() * .6 + 8, build: (kit, rig) => inspector(kit, rig, box, phase + sites.length)});
        }
    }
    const pools = plan.pools.map(([x, y, z, radius]) => ({position: [x * metres, y * metres + .1, z * metres], size: [radius * 2, radius * 2], color: warm}));
    if (!sites.length) return;
    // At most three frustum-culled batches, each around neighbouring sites.
    const groups = [];
    const gap = (a, b) => Math.hypot(...a.position.map((n, i) => n - b.position[i]));
    let seed = sites[0];
    while (seed && groups.length < 3) {
        groups.push({seed, sites: [], pools: [], rigs: 1});
        seed = sites.map(s => ({s, d: Math.min(...groups.map(g => gap(s, g.seed)))})).filter(c => c.d > 130).sort((a, b) => b.d - a.d)[0]?.s;
    }
    const nearest = item => [...groups].sort((a, b) => gap(item, a.seed) - gap(item, b.seed));
    for (const site of sites) {
        const group = nearest(site).find(g => g.rigs + site.rigs <= MAX_RIGS);
        if (!group) continue;
        group.sites.push(site);
        group.rigs += site.rigs;
    }
    for (const pool of pools) nearest(pool)[0].pools.push(pool);
    const root = new THREE.Group();
    root.name = 'station-works';
    const works = {root, unit, time: 0, clusters: groups.filter(g => g.sites.length).map(g => buildCluster(g.sites, g.pools, unit))};
    for (const cluster of works.clusters) {
        const {mesh} = cluster;
        // Work only for a batch that is actually drawn. Nothing pops: parts
        // leave the range below the size of a pixel, largest ones last.
        mesh.onBeforeRender = (renderer, scene, camera) => {
            const range = worksDistance(cluster, camera, unit, renderer);
            mesh.geometry.drawRange.count = range < TRIM_RANGE ? cluster.count : range < DETAIL_RANGE ? cluster.medium : range < WORK_RANGE ? cluster.coarse : 0;
            if (range < WORK_RANGE) cluster.animate(works.time);
        };
        if (cluster.pools) cluster.pools.onBeforeRender = (renderer, scene, camera) => {
            cluster.pools.geometry.drawRange.count = worksDistance(cluster, camera, unit, renderer) < POOL_RANGE ? Infinity : 0;
        };
        cluster.animate(0);
        root.add(cluster.root);
    }
    station.add(root);
    return works;
}
