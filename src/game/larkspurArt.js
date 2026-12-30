// The Larkspur, a radio observatory its crew shut down and left. Debris came
// in over the dish, tore the boom and cut the starboard radiator, all along one
// line. One unit is one metre and +Z is the front. Pilots fly through the
// maintenance gallery along Z, so nothing drawn here enters |x| < 56, |y| < 40.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { DISH_AT, DISH_LEAN, RIM, FOCUS, PETALS, RINGS, LOST, bowl, FRAMES } from './larkspurShape.js';
import {
    BAY, BURNT, CHASE, COLUMN, EMBER, FIN, HAZARD, MACHINE, METER, PLATE, POWER, RIB, STATUS, STROBE,
    fieldSheet, light, paint,
} from './multiplayer/driftArtKit.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2;
const shell = paint(0xb4bfc6, PLATE, { metal: .3, scale: .4 }), panel = paint(0x8a98a4, PLATE, { scale: .5 });
const slate = paint(0x4c5b6e, PLATE, { scale: .5 }), steel = paint(0x8593a0, PLATE, { scale: .6 });
const dark = paint(0x232c38, MACHINE, { metal: .7, scale: .6 }), works = paint(0x707d89, MACHINE, { metal: .7, scale: .6 });
const lining = paint(0x4b5a6a, MACHINE, { metal: .55, scale: .5 }), pit = paint(0x0b0f15, MACHINE, { metal: .3, scale: .6 });
const rib = paint(0x67747f, PLATE, { scale: .6 }), bone = paint(0xcfc9b8, PLATE, { scale: .6 });
// The flower's own blue-violet, on everything the station's owners were proud of.
const violet = paint(0x5d56b4, PLATE, { metal: .25, scale: .6 });
const stripe = paint(0xf0a52c, HAZARD, { metal: .2, scale: .6 }), amber = paint(0xc98320, PLATE, { metal: .25, scale: .6 });
const char = paint(0x655c58, BURNT, { metal: .55, scale: .6 }), rust = paint(0x9b5636, BURNT, { metal: .5, scale: .6 });
const fins = paint(0x6d8296, FIN, { metal: .6, scale: .5 }), foil = paint(0xc9b98c, PLATE, { metal: .7, scale: 1.4 });
const ICE = 0xbfeeff, WARM = 0xffd79a, HOT = 0xff6a24;

const span = (f, x0, x1, y0, y1, z0, z1, coat, bevel = 0, faces) =>
    f.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, coat, { bevel, faces });
// One half of a mirrored pair, so a drawing can pause between the two. The order
// of the pieces picks their skin offsets: keep it when moving a pause.
const half = (f, x, y, draw) => f.at([], [], g => draw(g, x * y), [x, y, 1]);
// STATUS, METER and CHASE follow the state colour: amber cells while the
// station sleeps, cyan-white once it runs. POWER lamps are dead until then.
const cell = (order, gain = 2.4) => light(STATUS, order, gain);
const feed = (order, gain = 2.7) => light(METER, Math.min(.985, order), gain);
const flood = (order, gain = 2.6, hex = ICE) => light(POWER, order, gain, hex);

// Gallery -------------------------------------------------------------------
function* gallery(f) {
    // Walls and decks around the clear bore. The lining sits behind the frames.
    for (const s of [1, -1]) {
        half(f, s, 1, g => {
            span(g, 63, 70, -50, 50, -107, 107, shell, 0, { 0: lining });
            span(g, 68, 75, 44, 56, -107, 107, slate, 1.6); span(g, 68, 75, -56, -44, -107, 107, slate, 1.6);
        });
        yield;
        half(f, s, 1, g => {
            for (const z of FRAMES) {
                span(g, 56.4, 63.4, -46, 46, z - 3.6, z + 3.6, rib, .8);
                span(g, 69.5, 73.5, -45, 45, z - 4.4, z + 4.4, slate, 1);
            }
        });
        yield;
        half(f, s, 1, g => {
            // Outer skin: shutters, louvres and one violet band down each flank.
            for (let i = 0; i < 5; i++) {
                const z = -86 + i * 43;
                span(g, 69.6, 71.6, 14, 38, z - 15, z + 15, i % 2 ? works : panel, .5);
                span(g, 69.6, 71.2, -38, -16, z - 15, z + 15, i % 2 ? panel : fins, .5);
            }
            span(g, 69.6, 71.8, -9, 3, -100, 100, violet, .4);
            for (let i = 0; i < 7; i++) g.lens(72, -3, -90 + i * 30, .7, 3, 9, flood((i * .37 + (s > 0 ? .1 : .5)) % 1, 1.9));
        });
        yield;
    }
    for (const s of [1, -1]) {
        half(f, 1, s, g => {
            for (const z of FRAMES) {
                span(g, -56.4, 56.4, 40.4, 47.4, z - 3.6, z + 3.6, rib, .8);
                span(g, -66, 66, 52.6, 56, z - 4.4, z + 4.4, slate, 1);
            }
        });
        yield;
        half(f, 1, s, g => {
            for (let i = 0; i < 5; i++) {
                // The graze took one roof panel and left its stringers.
                if (s > 0 && i === 3) continue;
                const z0 = FRAMES[i], z1 = FRAMES[i + 1];
                span(g, -68, 68, 47, 53, z0, z1, shell, 0, { 2: lining });
                for (const x of [-42, 0, 42]) span(g, x - 17, x + 17, 52.6, 54.4, z0 + 7, z1 - 7, i % 2 ? panel : works, .5);
            }
        });
        yield;
        half(f, 1, s, g => {
            // Mouths: a stepped collar with a striped sill set flush to the bore.
            for (const e of [-1, 1]) {
                const near = e * 104, far = e * 110, a = Math.min(near, far), b = Math.max(near, far);
                for (let i = 0; i < 7; i++) span(g, -56 + i * 16, -40.4 + i * 16, 40.3, 47, a, b, stripe, .6);
                span(g, -60, 60, 47, 60, a, b - .6 * (e > 0), shell, 1.6);
                span(g, -44, 44, 60, 66, a + 1, b - 1, slate, 1.4);
            }
        });
        yield;
    }
    for (const e of [-1, 1]) for (const s of [1, -1]) {
        half(f, s, 1, g => {
            const a = e > 0 ? 104 : -110, b = a + 6;
            for (let i = 0; i < 5; i++) span(g, 56.3, 63, -40 + i * 16, -24.4 + i * 16, a, b, stripe, .6);
            span(g, 63, 77, -47, 47, a, b - .6 * (e > 0), shell, 1.6);
            span(g, 77, 82, -30, 30, a + 1, b - 1, slate, 1.2);
            g.at([68.5, 53, a + 3], [0, 0, -HALF / 2], h => h.box(0, 0, 0, 15, 17, 5.6, slate, { bevel: 1.2 }));
            g.at([68.5, -53, a + 3], [0, 0, HALF / 2], h => h.box(0, 0, 0, 15, 17, 5.6, slate, { bevel: 1.2 }));
            // Threshold lamps. They're the last thing the cells still feed.
            for (const y of [-34, 34]) { g.lens(70, y, e * 110, 6, 3, .8, cell(y > 0 ? .1 : .6, 2.6)); g.glow(70, y, e * 111, 6, cell(y > 0 ? .1 : .6)); }
            g.lens(70, 0, e * 110, 3.4, 40, .8, flood(e > 0 ? .2 : .7, 2.2));
        });
        yield;
    }
    // The torn roof bay: bent stringers, curled skin and scorch.
    for (let i = 0; i < 7; i++) f.at([-54 + i * 18, 50, 50], [i % 3 === 1 ? .07 : -.04, 0, (i % 2 ? .05 : -.06)], g => g.box(0, 0, 0, 3, 4.4, 32, i % 3 ? char : steel, { bevel: .5 }));
    span(f, -68, -38, 47.4, 53, 36, 64, char); span(f, 47, 68, 47.4, 53, 36, 64, char);
    f.at([-31, 57, 52], [0, 0, .8], g => g.box(0, 0, 0, 13, 1.2, 23, rust, { bevel: .2 }));
    f.at([43, 56, 47], [.1, 0, -.62], g => g.box(0, 0, 0, 10, 1.2, 17, char, { bevel: .2 }));
    f.lens(39, 48.6, 40, 1.4, 1.2, 1.4, light(EMBER, .3, 1.8, HOT), 2.4);
    // Five petals over the front door.
    f.at([0, 53.5, 109.4], [], g => {
        for (let i = 0; i < 5; i++) g.at([], [0, 0, i * TAU / 5], h => h.slab([[-1.1, .9], [1.1, .9], [2.3, 4.2], [0, 6], [-2.3, 4.2]], 0, .8, violet, bone));
        g.lens(0, 0, .7, 1.8, 1.8, .6, cell(0, 2.6));
    });
    yield;
    // Floor route: the cells still run the lights toward the lifeboat.
    f.mirror((g, s) => {
        for (let i = 0; i < 17; i++) {
            const z = -96 + i * 12;
            if (FRAMES.some(q => Math.abs(q - z) < 5)) continue;
            const lamp = light(CHASE, (i * 2 / 17) % 1, 2.6);
            g.lens(51, -41.6, z, 3, 1.6, 6.4, lamp);
            if (i % 4 === 2) g.glow(51, -40.9, z, 4, lamp);
        }
        span(g, 47.4, 55.4, -47, -42.2, -103, 103, dark);
        // Overhead tubes, dead until the feed takes.
        for (let i = 0; i < 5; i++) {
            if (i === 3) continue;
            const z = [-86, -50, 0, 50, 86][i], long = i === 2 ? 46 : 22;
            span(g, 25.6, 32.4, 43.6, 47.2, z - long / 2 - 1.6, z + long / 2 + 1.6, slate);
            g.lens(29, 43.2, z, 4.6, 1.2, long, flood((i * .31 + (s > 0 ? 0 : .5)) % 1, 2.8));
            g.glow(29, 42, z, 9, flood((i * .31 + (s > 0 ? 0 : .5)) % 1));
        }
    });
    yield;
    // Tread plates down the middle of the floor.
    for (let i = 0; i < 5; i++) for (const x of [-30, 0, 30]) span(f, x - 13, x + 13, -47.2, -44.6, FRAMES[i] + 6, FRAMES[i + 1] - 6, x ? panel : works, .4);

    yield;
    // Starboard wall: the emergency feed, level with the relay.
    f.box(61, -20, 0, 5, 30, 34, slate, { bevel: 1.4 });
    for (let i = 0; i < 4; i++) f.at([58.6, -20, 0], [i * HALF, 0, 0], g => g.box(0, 13.4, 0, 4, 3.4, 23, stripe, { bevel: .5 }));
    f.tube([61, -20, 0], [57.2, -20, 0], 10.4, 9, 12, amber, { capCoat: pit });
    f.tube([60, -20, 0], [56.6, -20, 0], 4.2, 3.4, 8, steel, { capCoat: dark });
    f.at([57, -20, 0], [0, HALF, 0], g => { for (let i = 0; i < 8; i++) g.at([], [0, 0, i * TAU / 8], h => h.lens(6.6, 0, -.1, 2.2, 2.2, .8, feed(i * .012))); });
    f.glow(56.2, -20, 0, 9, feed(0));
    yield;
    // Its bus runs out to both mouths and up over the ceiling to the dish.
    for (const e of [-1, 1]) {
        for (const y of [-24, -16]) f.tube([60.6, y, e * 16], [60.6, y, e * 104], 1.7, 1.7, 6, amber);
        for (let i = 0; i < 9; i++) f.lens(60, -20, e * (22 + i * 9), 1.6, 2.4, 5, feed(.06 + i * .095));
        for (const i of [2, 5, 8]) f.glow(58, -20, e * (22 + i * 9), 4.4, feed(.06 + i * .095));
    }
    span(f, 59, 63, -5, 44, -26, -17, slate, .6); f.tube([59.6, -6, -21.5], [59.6, 44, -21.5], 1.7, 1.7, 6, amber);
    for (let i = 0; i < 4; i++) f.lens(58.2, 2 + i * 10, -21.5, 1.2, 5, 2.4, feed(.1 + i * .08));
    span(f, -60, 60, 44.4, 47.2, -26, -17, slate, .4); f.tube([-60, 43.6, -24], [60, 43.6, -24], 1.3, 1.3, 6, amber);
    for (let i = 0; i < 9; i++) f.lens(50 - i * 12.5, 43.8, -20, 6, 1.2, 2.4, feed(.42 + i * .06));
    yield;
    // Breakers, all thrown the same way before anyone left.
    span(f, 60, 63.4, -4, 28, 39, 61, dark, .5);
    for (let i = 0; i < 8; i++) f.at([61.4, i < 4 ? 20 : 6, 42.6 + (i % 4) * 4.9], [0, 0, -.5], g => { g.box(0, -2.6, 0, 1.4, 6, 1.9, bone, { bevel: .3 }); g.box(0, -5.6, 0, 2, 1.7, 2.6, i === 7 ? amber : violet, { bevel: .3 }); });
    f.lens(59.6, 26, 50, .8, 1.6, 16, cell(.35, 1.8));
    // The way out. The door was run back and pinned open.
    span(f, 61.6, 63.4, -36, 10, -61, -39, pit); span(f, 58, 63.4, 10, 14, -63, -37, stripe, .5);
    for (const z of [-62.4, -37.6]) span(f, 58, 63.4, -40, 10, z - 1.6, z + 1.6, steel, .4);
    span(f, 60, 61.8, -36, 10, -61, -55, bone, .3); f.lens(58, 16, -50, 1.2, 2.2, 14, cell(.7, 2.8)); f.glow(57, 16, -50, 6, cell(.7));
    for (let i = 0; i < 3; i++) f.at([62.4, -6, 76 + i * 8.6], [0, HALF, 0], g => {
        // Chevrons on the wall point aft to that door.
        for (const s of [-1, 1]) g.at([0, s * 4, 0], [0, 0, s * .7], h => h.box(0, 0, 0, 3, 11, 1.4, bone, { bevel: 0 }));
    });

    yield;
    // Port wall: five suit stations and no suits.
    for (let i = 0; i < 5; i++) f.at([-60.6, 0, -22 + i * 11], [], g => {
        g.box(-2, -6, 0, 1.2, 44, 9, pit, { bevel: 0 });
        for (const z of [-4.8, 4.8]) g.box(0, -6, z, 5, 46, 1.2, steel, { bevel: .2 });
        g.box(0, 18, 0, 5, 2.4, 9, violet, { bevel: .3 }); g.box(.6, 10, 0, 3.4, 1.4, 6.4, bone, { bevel: .2 });
        g.beam([-1, 9, 0], [-1, -20, 0], .8, works); g.box(.4, -26, 0, 5, 2.4, 7, dark, { bevel: .3 });
        g.lens(2.6, 18, 0, .5, 1, 4, cell(i / 5, 1.5));
    });
    yield;
    // Lockers strapped shut, and conduit through every bay.
    for (const [z0, z1] of [[-100, -72], [-64, -36], [36, 64], [72, 100]]) {
        const m = (z0 + z1) / 2;
        for (const [y, h] of [[-26, 24], [2, 26]]) for (const e of [-1, 1]) span(f, -63.4, -59.4, y - h / 2, y + h / 2, m + e * 6.6 - 5.8, m + e * 6.6 + 5.8, (z0 + y + e * 100) % 3 ? panel : works, .6);
        for (const y of [-26, 2]) span(f, -59.6, -58.8, y - 1.2, y + 1.2, m - 13, m + 13, amber);
        f.tube([-60, 28, z0], [-60, 28, z1], 1.6, 1.6, 6, dark); f.tube([-60, 34, z0], [-60, 34, z1], 2.2, 2.2, 6, violet);
    }
}

// Dish ------------------------------------------------------------------------
// Authored around +Z, then leaned up and to port.
const BURNED = new Set(['0/2', '1/1', '4/2', '4/1', '2/0', '3/0']);
const dishPoint = (r, t, lift = 0) => new Vector3(Math.cos(t) * r, Math.sin(t) * r, bowl(r) + lift);
function petal(f, i, r0, r1, coat, back) {
    const gap = .5, thick = 1.5, at = (r, side, lift) => dishPoint(r, (i + side) * TAU / PETALS + (side ? -gap : gap) / r, lift);
    const face = [at(r0, 0, 0), at(r0, 1, 0), at(r1, 1, 0), at(r1, 0, 0)], rear = [at(r0, 0, -thick), at(r0, 1, -thick), at(r1, 1, -thick), at(r1, 0, -thick)];
    const middle = face.reduce((m, p) => m.addScaledVector(p, .25), new Vector3());
    f.piece();
    f.quad(face, coat, new Vector3(0, 0, 1));
    f.quad(rear, back, new Vector3(0, 0, -1));
    for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4, out = face[k].clone().add(face[n]).multiplyScalar(.5).sub(middle);
        f.quad([face[k], face[n], rear[n], rear[k]], steel, out);
    }
}
function* dish(f) {
    for (let i = 0; i < PETALS; i++) {
        f.at(DISH_AT, DISH_LEAN, g => {
            const t = i * TAU / PETALS, torn = i === 2 || i === 3;
            RINGS.forEach(([r0, r1], k) => {
                const id = i + '/' + k;
                if (LOST.has(id)) return;
                const coat = BURNED.has(id) ? char : k === 0 && i % 2 === 0 ? violet : (i * 3 + k) % 5 === 0 ? panel : shell;
                petal(g, i, r0, r1, coat, BURNED.has(id) ? char : slate);
            });
            // Backing frame. It shows wherever a petal is gone.
            RINGS.forEach(([r0, r1], k) => {
                if (torn && k === 2) return;
                const a = dishPoint(r0, t, -4.6), b = dishPoint(r1, t, -3.4);
                g.beam(a.toArray(), b.toArray(), 1.8, torn ? char : works);
                if (i === 2 && k > 0) return;
                const p = dishPoint(r1, t, -3.6), q = dishPoint(r1, t + TAU / PETALS, -3.6);
                g.beam(p.toArray(), q.toArray(), k === 2 ? 2.6 : 1.8, i > 0 && i < 5 ? char : works);
            });
            if (LOST.has(i + '/2')) return;
            // The feed climbs every other rib.
            if (i % 2 && !LOST.has(i + '/1')) for (let k = 0; k < 3; k++) {
                const p = dishPoint(31 + k * 21, t, .5);
                g.at(p.toArray(), [0, 0, t], h => h.lens(0, 0, 0, 9, 1.5, 1.2, feed(.88 + k * .035)));
            }
            // Rim lamps: the restored station shows the bite as a gap.
            const lamp = flood((i * .43) % 1, 2.8), p = dishPoint(RIM - 1, t + TAU / PETALS / 2, .8);
            g.at(p.toArray(), [0, 0, t + TAU / PETALS / 2], h => h.lens(0, 0, 0, 2.4, 15, 1, lamp, i % 2 ? 9 : 0));
        });
        if (i % 4 === 3) yield;
    }
    f.at(DISH_AT, DISH_LEAN, g => {
        // One petal folded back on its last bolts.
        g.at(dishPoint(70, 5 * TAU / PETALS - .08, -7).toArray(), [-.5, .3, .35], h => h.box(-7, 8, 0, 17, 20, 1.4, rust, { bevel: .2 }));
        // Pits along the debris line.
        for (const [r, t, s] of [[34, .95, 4.2], [58, .28, 3.4], [80, 1.75, 4], [52, 1.72, 2.6], [30, 5.6, 2.4], [77, .16, 2.8]]) {
            const p = dishPoint(r, t, .15);
            g.tube([p.x, p.y, p.z - 1.2], [p.x, p.y, p.z + .5], s, s * .8, 7, char, { capCoat: pit });
        }
        // Hub, turned ring and the receiver cabin behind the vertex.
        g.lathe([[0, -26], [13, -26], [17, -22], [17, -12], [21, -9], [21, -3], [17.4, 1.6], [12, 2.6], [11, 6], [0, 6]], 12, [dark, slate, shell, slate, violet, steel, slate, bone, dark]);
        for (let i = 0; i < 6; i++) g.at([], [0, 0, i * TAU / 6], h => { h.box(17.4, 0, -17, 3, 7, 8, i % 2 ? works : fins, { bevel: .5 }); h.lens(14.6, 0, 2.6, 2.4, 5, .8, feed(.88 + i * .017)); });
        g.glow(0, 0, 7.4, 10, feed(.9));
        // Feed head. One leg parted, so it has sagged off the axis.
        g.at([2.6, -4.4, FOCUS - 5], [.13, .09, 0], h => {
            h.lathe([[0, -6], [3.4, -6], [7, -1], [7, 3], [4.6, 5], [4.6, 11], [0, 11]], 8, [pit, bone, violet, slate, shell, dark]);
            for (let i = 0; i < 4; i++) h.at([], [0, 0, i * HALF], k => k.box(6.4, 0, 1.4, 3, 3, 5, dark, { bevel: .4 }));
            h.lens(0, 0, -6.4, 4, 4, 1, flood(.1, 3)); h.glow(0, 0, -7.6, 13, flood(.1));
            h.lens(0, 0, 11.6, 1.6, 1.6, 1.6, light(STROBE, .2, 3.2, 0xffffff), 4);
        });
        // Elevation bearing.
        g.tube([-24, 0, -21], [24, 0, -21], 7, 7, 10, dark); g.mirror(h => h.tube([24, 0, -21], [27, 0, -21], 9.4, 9.4, 10, violet, { capCoat: steel }));
    });
    yield;
    // Pedestal off the gallery's port shoulder, with a forked yoke.
    span(f, -100, -74, 6, 64, -78, -18, shell, 3); span(f, -104, -96, 14, 54, -70, -26, works, 1.2);
    span(f, -98, -78, 63, 71, -72, -24, slate, 1.6); f.box(-88, 35, -17.4, 17, 30, 2.4, fins, { bevel: .4 });
    f.tube([-88, 68, -48], [-104, 80, -51], 13, 11, 8, slate);
    f.beam([-100, 76, -50], [-120, 86, -47], 15, shell); f.beam([-100, 76, -56], [-158, 84, -58], 13, slate);
    f.beam([-92, 30, -62], [-144, 80, -60], 6, works);
    for (let i = 0; i < 5; i++) f.lens(-88, 15 + i * 9.4, -15.9, 9, 3, .8, feed(.78 + i * .02));
    f.glow(-88, 36, -15, 7, feed(.8));
}

// Boom ------------------------------------------------------------------------
function* boom(f) {
    const lattice = (g, length, bays, size, coat) => g.at([], [0, HALF, 0], h => h.truss(0, length, size, bays, coat, 2, dark));
    span(f, 58, 88, 55.6, 72, -38, -8, slate, 2); span(f, 62, 84, 71, 75, -34, -12, stripe, .6);
    f.at([80, 64, -23], [0, 0, .2], g => { lattice(g, 70, 5, 14, works); g.tube([0, 0, 0], [68, 0, 0], 2.4, 2.4, 6, amber); g.box(36, 0, 0, 5, 18, 18, violet, { bevel: .8 }); });
    yield;
    // Where it parted.
    f.at([149, 78, -23], [0, 0, .2], g => {
        g.box(0, 0, 0, 5, 18, 18, char, { bevel: .8 });
        g.lens(3.2, 3, 2, 1.4, 1.4, 1.4, light(EMBER, .7, 2, HOT), 3);
    });
    // One longeron still holds the outer length.
    f.beam([148, 71, -30], [162, 65, -29], 2.4, rust); f.beam([162, 65, -29], [167, 57, -28], 2.4, rust);
    f.at([163, 58, -21], [0, .06, -.72], g => {
        g.box(0, 0, 0, 4, 17, 17, char, { bevel: .7 });
        lattice(g, 58, 4, 14, works); g.box(30, 0, 0, 5, 18, 18, violet, { bevel: .8 });
    });
    yield;
    // Receiver box at the tip. The horns were capped before the crew left.
    f.at([211, 15, -24], [0, .06, 0], g => {
        g.box(0, 0, 0, 34, 28, 30, shell, { bevel: 2.4 }); g.box(0, 0, 0, 35.4, 6, 31, violet, { bevel: .6 });
        g.box(-4, -16.5, 0, 22, 7, 22, dark, { bevel: 1 }); g.box(18.5, 0, 0, 5, 20, 20, fins, { bevel: .6 });
        for (const [x, y] of [[-8.5, 7], [8.5, 7], [-8.5, -8], [8.5, -8]]) {
            g.tube([x, y, 14], [x, y, 25], 3.2, 6.6, 8, works);
            g.tube([x, y, 24.6], [x, y, 27], 7.2, 6.2, 8, foil); g.box(x, y, 27, 9.6, 1, .6, amber, { bevel: 0 });
        }
        g.lens(0, 0, 15.8, 5, 2, .8, cell(.25, 2.6)); g.glow(0, 0, 17, 5, cell(.25));
        g.lens(15, 10.6, 15.3, 3, 3, .8, flood(.4, 2.6)); g.glow(15, 10.6, 16.6, 8, flood(.4));
    });
}

// Quarters and lifeboat berth ----------------------------------------------------
const HOME = [114, -14], BERTH = [114, -90];
function* quarters(f) {
    f.at([HOME[0], HOME[1], 0], [], g => {
        g.lathe([[0, -92], [14, -92], [22, -86], [34, -74], [34, -30], [34, 14], [34, 44], [26, 54], [16, 56], [0, 56]], 12, [dark, slate, shell, shell, panel, shell, slate, steel, works]);
        for (const z of [-74, -30, 14, 44]) g.arc(33, 36, 2.2, 0, TAU, 12, slate, { bevel: .6 });
        g.arc(33.6, 35, 5, 0, TAU, 12, violet);
    });
    yield;
    // Storm shutters are down over every port. The restored line leaks round them.
    for (const first of [0, 6]) {
        f.at([HOME[0], HOME[1], 0], [], g => {
            for (let i = first; i < first + 6; i++) {
                const t = (i + .5) * TAU / 12;
                if (Math.cos(t) < -.8) continue;
                g.at([], [0, 0, t], h => {
                    for (const z of [-52, 29]) {
                        h.box(33.4, 0, z, 2, 10, 19, dark, { bevel: .3 }); h.box(34.4, 0, z, 1.6, 7, 14, i % 4 ? panel : bone, { bevel: .4 });
                        if (i % 2) for (const s of [-1, 1]) h.lens(34.2, s * 4.2, z, .8, .9, 15, flood((i * .29 + (z > 0 ? .4 : 0)) % 1, 2.4, i % 4 === 1 ? WARM : ICE));
                    }
                });
            }
        });
        yield;
    }
    f.at([HOME[0], HOME[1], 0], [], g => {
        // Forward lock.
        g.box(0, 0, 57.5, 22, 24, 5, slate, { bevel: 1.2 }); g.box(0, 0, 60, 13, 17, 1.4, dark, { bevel: .3 }); g.box(0, 13, 59.6, 16, 2.6, 2, stripe, { bevel: .3 });
        g.lens(0, 9.4, 60.8, 9, 1.4, .6, cell(.5, 2.2));
        // Arrays folded and strapped for the long wait.
        g.box(0, 36, -8, 30, 5, 62, works, { bevel: .8 });
        for (let i = 0; i < 6; i++) g.box((i % 2 ? .8 : -.8), 39.7 + i * 2, -8, 26, 1.5, 56, i % 2 ? fins : slate, { bevel: 0 });
        for (const z of [-28, 12]) g.box(0, 45, z, 29.4, 14.4, 3, amber, { bevel: .4 });
    });
    yield;
    // Collar through to the gallery door.
    span(f, 73, 86, -38, 14, -68, -32, slate, 2); span(f, 75, 80, -41, 17, -58, -42, stripe, .8);

    yield;
    // The berth hangs beneath, facing forward. It's empty.
    const [x, y] = BERTH;
    span(f, x - 15, x + 15, -60, -46, -34, 74, slate, 2); span(f, x - 9, x + 9, -63, -59, 14, 72, works, .6);
    f.at([x, y, 0], [], g => {
        g.box(0, 0, 4, 58, 56, 10, shell, { bevel: 2.4 }); g.box(0, 0, -4, 40, 40, 8, works, { bevel: 1.4 });
        // Soot where the boat's motor lit, and the hatch it left behind.
        for (let i = 0; i < 9; i++) { const long = [27, 21, 25, 19, 26, 22, 27, 20, 24][i]; g.at([0, 0, 9.05], [0, 0, i * TAU / 9 + .2], h => h.slab([[8, -4.6], [8, 4.6], [long, 1], [long, -1]], 0, .35, char, char)); }
        g.lathe([[9.6, 8], [14.6, 8], [14.6, 12], [12.6, 14], [9.8, 14], [9.8, 9.4], [0, 9.4]], 12, [steel, bone, steel, slate, dark, pit]);
        for (let i = 0; i < 12; i++) g.at([], [0, 0, i * TAU / 12], h => h.lens(13.6, 0, 13.4, 1.6, 4, 1, cell(i / 12, 2.8)));
        g.glow(0, 0, 15, 15, cell(0));
        for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.box(u * 23, v * 21, 9.6, 6, 6, 3, dark, { bevel: .6 }); g.tube([u * 18, v * 16, 9], [u * 16.6, v * 14.8, 18], 1.6, 1.3, 6, steel); }
    });
    yield;
    f.at([x, y, 0], [], g => {
        // Six seats, six lamps: everyone was aboard.
        for (let i = 0; i < 6; i++) g.lens(-9 + i * 3.6, 24.4, 9.4, 2.2, 2.2, .8, cell(.05, 2.8));
    });
    yield;
    for (const s of [1, -1]) {
        // Striped jaws, thrown wide on their hinges.
        f.at([x, y, 0], [], g => half(g, s, 1, h => {
            for (const z of [32, 62]) h.at([14, 26, z], [0, 0, .74], k => {
                k.tube([0, 0, -5], [0, 0, 5], 4.2, 4.2, 8, dark);
                k.at([-14, -22, 0], [], m => {
                    m.arc(24, 29.4, 3.4, -1, 1, 8, stripe, { bevel: .7, inside: dark });
                    m.arc(22.6, 24.2, 2.4, -.8, -.4, 2, bone); m.arc(22.6, 24.2, 2.4, .1, .5, 2, bone);
                    m.at([], [0, 0, -1], q => { q.box(26.6, 0, 0, 8, 4, 9, steel, { bevel: .8 }); q.lens(26.6, 0, 4.7, 4, 2, .8, cell(z / 60 % 1, 3)); q.glow(26.6, 0, 6, 7, cell(z / 60 % 1)); });
                });
            });
            h.tube([10, 27, 44], [30, 22, 60], 1.3, 1.3, 6, works);
        }));
        yield;
        f.at([x, y, 0], [], g => half(g, s, 1, h => {
            // Launch rails and their lead-out lights.
            h.box(17, -25, 50, 4.4, 5, 88, steel, { bevel: .8 }); h.box(17, -27.6, 88, 6.6, 6, 10, stripe, { bevel: .8 });
            h.beam([17, -26, 14], [24, -8, 6], 2.6, works);
            for (let i = 0; i < 7; i++) h.lens(17, -22.2, 18 + i * 10.6, 2, .9, 6, light(CHASE, i / 7, 3));
            h.glow(17, -21.6, 82, 5, light(CHASE, 6 / 7, 1));
            h.box(17, -23, 5, 7, 12, 11, slate, { bevel: 1 });
        }));
        yield;
    }
    f.at([x, y, 0], [], g => {
        for (const z of [30, 66]) g.box(0, -26, z, 36, 2.6, 5, works, { bevel: .5 });
    });
    f.lens(x, -61, 74.6, 12, 2, .8, flood(.6, 2.8)); f.glow(x, -61, 76, 10, flood(.6));
}

// Radiators ---------------------------------------------------------------------
function* radiators(f) {
    span(f, -92, 62, -72, -56, -15, 15, slate, 2); span(f, -96, 58, -67, -61, 14, 18, amber, .8);
    for (const x of [-80, -46, -8, 32]) span(f, x - 7, x + 7, -76, -54, -19, 19, works, 1.2);
    yield;
    const bank = (x, half, y1, z, drop) => {
        span(f, x - half, x + half, y1, -80, z - 1.3, z + 1.3, fins);
        for (const s of [-1, 1]) span(f, x + s * half - 1.6, x + s * half + 1.6, y1 - 1, -71, z - 2.2, z + 2.2, steel, .5);
        const rows = Math.round((-80 - y1) / drop);
        for (let i = 0; i <= rows; i++) { const y = -80 + (y1 + 80) * i / rows; span(f, x - half, x + half, y - 1.5, y + 1.5, z - 2.3, z + 2.3, i === rows ? violet : slate, .4); }
        for (const u of [-.4, .4]) for (const s of [-1, 1]) f.beam([x + u * half, -74, z + s * 1.9], [x + u * half, y1 + 2, z + s * 1.9], 1.1, amber);
        for (let i = 0; i < 6; i++) f.lens(x, -86 + (y1 + 92) * i / 5, z + 2.3, half * 1.3, 1.7, .8, light(CHASE, i / 6, 2.4));
    };
    bank(-78, 17, -142, -5, 22);
    yield;
    bank(-40, 18.5, -194, 5, 24);
    yield;
    bank(-1, 17, -172, -5, 23);
    yield;
    f.lens(-40, -195.6, 5, 3, 1.6, 3, light(STROBE, .85, 3.2, 0xffffff), 4.6);
    // Holed by the same debris.
    f.at([-6, -118, -5], [], g => { g.slab([[-7, -5], [1, -8], [8, -2], [5, 7], [-4, 8]], -2, 2.1, char, rust); g.slab([[-4, -3], [2, -5], [5, 0], [2, 4], [-3, 4]], -2.4, 2.6, pit); });
    // Starboard bank: sheared off below its second row.
    span(f, 21, 55, -102, -80, 3.7, 6.3, fins); for (const s of [-1, 1]) span(f, 38 + s * 17 - 1.6, 38 + s * 17 + 1.6, s > 0 ? -121 : -106, -71, 2.8, 7.2, s > 0 ? char : steel, .5);
    for (const y of [-80, -102]) span(f, 21, 55, y - 1.5, y + 1.5, 2.7, 7.3, y < -90 ? char : slate, .4);
    for (const [x, w, h] of [[25, 7, 13], [33, 8, 6], [42, 8, 10], [50, 6, 17]]) span(f, x - w / 2, x + w / 2, -103 - h, -103, 3.9, 6.1, rust);
    f.at([48, -119, 6], [.34, 0, .3], g => g.box(0, -8, 0, 13, 17, 2, char, { bevel: .2 }));
    f.lens(29, -112, 6.4, 1.4, 1.4, 1.4, light(EMBER, .1, 1.8, HOT), 2.4);
    yield;
    // Tank farm under the port shoulder, bled down and tagged.
    for (const [y, z0, z1, coat] of [[-8, -84, -14, shell], [-36, -84, -14, bone], [-22, -4, 60, shell]]) {
        f.tube([-90, y, z0], [-90, y, z1], 12.4, 12.4, 10, coat); f.tube([-90, y, z0], [-90, y, z0 - 6], 12.4, 6, 10, slate); f.tube([-90, y, z1], [-90, y, z1 + 6], 12.4, 6, 10, slate);
        for (const u of [.22, .78]) { const z = z0 + (z1 - z0) * u; f.tube([-90, y, z - 1.6], [-90, y, z + 1.6], 13.2, 13.2, 10, u < .5 ? violet : slate); span(f, -84, -73, y - 4, y + 4, z - 3, z + 3, works, .6); }
        f.lens(-90, y, z1 + 6.6, 4, 4, 1.2, cell((z1 + 90) / 160, 1.8));
    }
}

// Wire, whips, feed legs and torn ends: thin enough to brush past, never solid -------
const rigging = f => {
    const line = (points, r, coat) => { for (let i = 1; i < points.length; i++) f.tube(points[i - 1], points[i], r, r, 5, coat, { caps: false }); };
    line([[147, 82, -17], [158, 74, -12], [166, 60, -14]], .7, amber); line([[147, 72, -16], [155, 56, -10], [168, 50, -15]], .6, dark);
    line([[-76, 60, -46], [-60, 78, -44], [-30, 60, -30], [-10, 56, -24]], .8, amber);
    line([[-124, 84, -36], [-104, 72, -28], [-86, 66, -30]], .8, dark);
    f.at(DISH_AT, DISH_LEAN, g => {
        for (const t of [3.5, 5.6]) { const p = dishPoint(72, t, .6); g.beam(p.toArray(), [2.6 + Math.cos(t) * 5, -4.4 + Math.sin(t) * 5, FOCUS - 3], 1.9, steel); }
        g.beam([4, 1, FOCUS - 3], [15, 25, FOCUS - 14], 1.7, char); g.beam([15, 25, FOCUS - 14], [13, 34, FOCUS - 25], 1.5, char);
        const stub = dishPoint(68, 1.38, -2); g.beam(stub.toArray(), [stub.x - 2, stub.y - 8, stub.z + 13], 1.8, char);
        for (const [i, bend] of [[2, 13], [3, 7]]) {
            const t = i * TAU / PETALS, a = dishPoint(68, t, -3.4), b = dishPoint(83, t + .06, -3.4 - bend);
            g.beam(a.toArray(), b.toArray(), 1.7, char);
        }
    });
    f.at([149, 78, -23], [0, 0, .2], g => { for (const [y, z, a, b, l] of [[7, 7, .5, .3, 14], [7, -7, .9, -.3, 10], [-7, 7, -.35, .2, 9]]) g.beam([0, y, z], [l, y + a * l, z + b * l], 1.9, char); });
    f.beam([229, 19, -25], [247, 25, -26], 1.7, works); f.box(247, 25, -26, 3, 5, 5, bone, { bevel: .5 });
    f.lens(247, 29, -26, 1.6, 2, 1.6, light(STROBE, .55, 3.4, 0xff3d2e), 5);
    // The boat's umbilical, unplugged and coiled rather than torn.
    line([[136, -112, 10], [141, -122, 16], [140, -130, 24], [134, -128, 29], [135, -122, 25]], .9, amber);
    f.tube([135, -122, 25], [135.4, -119, 23.6], 1.7, 1.4, 6, steel, { capCoat: dark });
    // Hoses off the sheared radiator.
    line([[26, -118, 5], [23, -130, 9], [27, -141, 8]], .7, amber); line([[43, -113, 5], [40, -126, 1], [44, -133, -4]], .6, dark);
    for (const [x, z, h] of [[-44, -92, 34], [-34, -92, 24], [52, -84, 28]]) { f.beam([x, 55, z], [x, 55 + h, z], .9, steel); f.beam([x - 4, 55 + h * .72, z], [x + 4, 55 + h * .72, z], .6, steel); f.box(x, 56.4, z, 5, 4, 5, dark, { bevel: .6 }); }
    f.lens(-44, 90, -92, 1.4, 1.8, 1.4, light(STROBE, .35, 3.4, 0xff3d2e), 4);
};
// Search aerial on the roof. It turns again once the bus is live.
const aerial = f => {
    f.tube([0, -3, 0], [0, 2, 0], 3, 2.4, 8, dark); f.box(0, 4, 0, 34, 7, 1.6, shell, { bevel: .4 }); f.box(0, 4, -2, 30, 1.6, 3, works, { bevel: .3 });
    f.mirror(g => g.box(12, 4, 1, 5, 7.4, .6, violet, { bevel: 0 })); f.lens(0, 8.4, 0, 8, 1.2, 1.2, flood(.3, 2.6)); f.glow(0, 9, 0, 7, flood(.3));
};
const aerialMast = f => { span(f, 24, 44, 54, 60, -78, -58, slate, 1); f.tube([34, 60, -68], [34, 74, -68], 4, 2.6, 8, works); f.box(34, 66, -68, 9, 3, 9, violet, { bevel: .5 }); };

// Light sheets -----------------------------------------------------------------------
// The bus lights the walls themselves, one pool between each pair of frames.
const wash = () => {
    const quads = [], wall = x => { for (let i = 0; i < 5; i++) { const a = FRAMES[i] - 12, b = FRAMES[i + 1] + 12, l = Math.max(a, -103), h = Math.min(b, 103), u = z => (z - a) / (b - a);
        quads.push([[x, -40, l, u(l), -.15], [x, -40, h, u(h), -.15], [x, 46, h, u(h), .95], [x, 46, l, u(l), .95]]); } };
    wall(-58.2); wall(58.2);
    for (const y of [-43.6, 46.6]) for (const i of y < 0 ? [0, 1, 2, 3, 4] : [0, 1, 2, 4]) {
        const a = FRAMES[i] + 3, b = FRAMES[i + 1] - 3;
        quads.push([[-55, y, a, 0, 0], [55, y, a, 1, 0], [55, y, b, 1, 1], [-55, y, b, 0, 1]]);
    }
    // Outside, the same light pools on the flanks, the bowl and the empty berth.
    for (const x of [-72.4, 72.4]) for (let i = 0; i < 5; i++) {
        const z = -86 + i * 43;
        quads.push([[x, -52, z - 27, 0, 0], [x, -52, z + 27, 1, 0], [x, 50, z + 27, 1, 1], [x, 50, z - 27, 0, 1]]);
    }
    const [bx, by] = BERTH, p = new Vector3(), corner = (x, y, u, v) => [...p.set(x, y, 13).applyMatrix4(dishFrame).toArray(), u, v];
    quads.push([[bx - 30, by - 29, 9.6, .08, .08], [bx + 30, by - 29, 9.6, .92, .08], [bx + 30, by + 29, 9.6, .92, .92], [bx - 30, by + 29, 9.6, .08, .92]]);
    quads.push([corner(-78, -78, 0, 0), corner(78, -78, 1, 0), corner(78, 78, 1, 1), corner(-78, 78, 0, 1)]);
    return fieldSheet(BAY, quads);
};
const dishFrame = new Matrix4().compose(new Vector3(...DISH_AT), new Quaternion().setFromEuler(new Euler(...DISH_LEAN)), new Vector3(1, 1, 1));
const focus = () => {
    const quads = [], p = new Vector3();
    for (let i = 0; i < 3; i++) {
        const c = Math.cos(i * Math.PI / 3), s = Math.sin(i * Math.PI / 3);
        const at = (r, z, u, v) => [...p.set(c * r + 2.6 * (1 - v), s * r - 4.4 * (1 - v), z).applyMatrix4(dishFrame).toArray(), u, v];
        quads.push([at(-3, FOCUS - 12, 0, 0), at(3, FOCUS - 12, 1, 0), at(48, 13, 1, 1), at(-48, 13, 0, 1)]);
    }
    return fieldSheet(COLUMN, quads);
};

const pose = (v, put) => {
    put('gallery'); put('dish'); put('boom'); put('quarters'); put('radiators'); put('rigging');
    put('aerial', 34, 77, -68, 0, v.turn, 0);
    // The lit wall climbs with the feed, then settles at full.
    const lit = Math.max(v.open, v.work * (.12 + .4 * v.progress));
    if (lit > .02) put('wash', 0, 0, 0, 0, 0, 0, 1, lit * .85);
    if (v.open > .02) put('focus', 0, 0, 0, 0, 0, 0, 1, v.open);
};

export const LARKSPUR = {
    scale: 1, exact: true, turn: [0, .5, .8], pose,
    ink: { idle: 0xff9630, working: 0xffc05a, open: 0xc2f2ff, closed: 0xff5140 },
    power: 0, powers: { working: .3 }, levels: { idle: .34, working: .9, open: 1.15, closed: .08 },
    parts: { gallery: [function* (f) { yield* gallery(f); aerialMast(f); }, 30], dish: [dish, 20], boom: [boom, 24], quarters: [quarters, 20], radiators: [radiators, 32], rigging: [rigging, 40], aerial: [aerial, 12] },
    fields: { wash, focus },
};
