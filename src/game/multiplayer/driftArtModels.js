// The hardware pilots find in The Drift. One unit is one metre and +Z is the
// working end. Each model lists its merged parts and places them every frame.
import { MathUtils } from 'three';
import {
    BAY, BURNT, CHASE, COLUMN, DRIVE, EMBER, FIN, Forge, HAZARD, MACHINE, METER, PLATE, PLUME, POWER, RIB, RIM, STATUS, STROBE,
    fieldSheet, light, paint,
} from './driftArtKit.js';
import { ENCOUNTERS } from './driftArtEncounters.js';

const { smoothstep } = MathUtils;
const TAU = Math.PI * 2, HALF = Math.PI / 2;

const steel = paint(0x8593a0), slate = paint(0x4c5b6e), navy = paint(0x34486a), dark = paint(0x232c38, MACHINE, { metal: .7 });
const works = paint(0x76828d, MACHINE, { metal: .7 }), bone = paint(0xcfc9b8), hazard = paint(0xf0a52c, HAZARD, { metal: .2 });
const amber = paint(0xe79a24, PLATE, { metal: .25 }), rust = paint(0x9b5636, BURNT, { metal: .5 }), char = paint(0x655c58, BURNT, { metal: .55 });
const fins = paint(0x6d8296, FIN, { metal: .6 }), foil = paint(0xd5dfe6, PLATE, { metal: .8, scale: 3 });
const pit = paint(0x0b0f15, MACHINE, { metal: .3 });
const RED = 0xff3d2e, GREEN = 0x46ff94, AMBER = 0xffa52b, WARM = 0xffd79a, ICE = 0xa8e8ff, FLAME = 0x6fc4ff;
const throat = { ...pit, throat: light(DRIVE, 0, 2.4, FLAME) };

export const GATE_APERTURE = 115, SLIP_APERTURE = 65;
export const HIT_RADIUS = Object.freeze({ pallet: 12, vault: 17, relay: 16, tug: 30, freighter: 48, pod: 13, sentry: 16, wreckage: 27 });

// Pallet ------------------------------------------------------------------
// Four sealed crates in a tow sled. One amber jaw holds each long side.
const palletSled = f => {
    f.at([], [], g => g.truss(-6.6, 6.6, 1.7, 4, works, .34, dark));
    for (const s of [-1, 1]) {
        // Octagonal end frames, with a cold-gas pod at each corner.
        f.at([0, 0, s * 7.1], [], g => {
            g.lathe([[3.1, -.55], [5.15, -.55], [5.15, .55], [3.1, .55], [3.1, -.55]], 8, [slate, steel, slate, dark]);
            for (let i = 0; i < 4; i++) g.at([], [0, 0, i * HALF], h => {
                h.beam([.4, 0, 0], [3.4, 0, 0], .75, works);
                h.box(4.1, 4.1, 0, 2.1, 2.1, 1.9, bone, { bevel: .35 });
                h.tube([4.6, 4.6, 0], [5.5, 5.5, 0], .42, .6, 6, dark);
                h.box(4.1, 4.1, s * 1, 1.15, 1.15, .22, dark);
                h.lens(4.1, 4.1, s * 1.14, .62, .62, .12, light(STATUS, i / 4, 2.4), .95);
            });
        });
        f.tube([0, 0, s * 7], [0, 0, s * 8.1], 1.7, 1.3, 8, hazard);
        f.tube([0, 0, s * 8.1], [0, 0, s * 9.1], .55, .55, 8, dark);
        // Tow eye.
        f.at([0, 0, s * 9.9], [HALF, 0, 0], g => g.arc(.55, 1.05, .28, 0, TAU, 8, steel));
        f.mirror(g => g.beam([4.95, 0, s * 7], [4.95, 0, s * 3.9], .55, steel));
        f.at([], [0, 0, HALF], g => g.mirror(h => h.beam([4.95, 0, s * 7], [4.95, 0, s * 3.9], .55, steel)));
    }
};
const palletCrate = f => {
    const shell = paint(0x67808b, RIB, { metal: .3 }), end = paint(0x8ea0a4);
    f.box(0, 0, 0, 3.55, 3.55, 12.2, shell, { bevel: .22, faces: { 4: end, 5: end } });
    for (const z of [-5.6, 5.6]) f.box(0, 0, z, 3.8, 3.8, .7, slate, { bevel: .15 });
    // Release straps meet beneath the jaw.
    f.box(0, 0, 0, 3.75, 3.75, 1.5, slate, { bevel: .1 });
    f.lens(.9, 1.8, 4.2, .8, .1, .3, light(METER, .6, 1.8));
    f.box(1.79, .8, -3.6, .08, 1.1, 2.6, bone, { bevel: 0 });
};
const palletClamp = f => {
    // Placed against the +X side. The two hooks bridge the crate seam.
    f.box(4.45, 0, 0, .8, 6.3, 3.3, amber, { bevel: .25 });
    f.mirrorY(g => {
        g.box(4.25, 3.35, 0, 1.6, 1, 2.6, amber, { bevel: .25 });
        g.box(5.25, 2.25, 0, 1.1, 1.5, 3.7, hazard, { bevel: .2 });
        g.tube([4.8, 1.3, 1.4], [5.5, 2.4, 1.4], .3, .3, 6, dark);
        g.tube([4.8, 1.3, -1.4], [5.5, 2.4, -1.4], .3, .3, 6, dark);
    });
    f.tube([4.7, 0, 0], [6.1, 0, 0], 1.85, 1.55, 8, dark);
    f.tube([6.1, 0, 0], [6.55, 0, 0], 1.2, 1, 8, light(STATUS, .1, 2.6));
    for (let i = 0; i < 4; i++) f.at([5.95, 0, 0], [i * HALF + HALF / 2, 0, 0], g => g.box(.3, 1.45, 0, 1.2, .5, .55, steel, { bevel: .1 }));
    f.glow(6.8, 0, 0, 3.1, light(STATUS, .1, 1));
};

// Vault ---------------------------------------------------------------------
// An armoured drum. Six leaves close over the bay behind a dial of bolts.
const armour = paint(0x55616b), plateRed = paint(0xa23a30, PLATE, { metal: .3 });
const vaultBody = f => {
    f.lathe([[0, -9], [7.5, -9], [10.7, -6.4], [11.4, -2], [11.4, 3], [10.6, 6.6], [9.5, 7.4], [8.1, 7.4], [7.9, 6.4], [7.7, -2.5], [0, -2.5]], 6,
        [works, armour, armour, slate, armour, steel, hazard, dark, pit, dark], { spin: 0 });
    for (let i = 0; i < 6; i++) f.at([], [0, 0, i * TAU / 6], g => {
        // Shock ribs over the seams carry the drum if it's dropped.
        g.box(11.5, 0, -1, 2.9, 3.1, 13.4, armour, { bevel: .7 });
        g.box(12.4, 0, 3.4, 2.1, 3.5, 2.6, i % 2 ? plateRed : steel, { bevel: .4 });
        g.box(12.3, 0, -4.6, 2.2, 2.2, 3.2, dark, { bevel: .3 });
        g.lens(13.02, 0, -.6, .3, .9, 3.6, light(METER, (i + .4) / 6, 2.4), 0);
        g.box(12.3, 0, 4.9, 1.5, 2.1, .3, dark, { bevel: 0 });
        g.lens(12.3, 0, 5.1, .9, 1.5, .24, light(METER, (i + .4) / 6, 2.6));
        g.glow(12.6, 0, 5.4, 1.9, light(METER, (i + .4) / 6, 1));
        g.at([], [0, 0, TAU / 12], h => {
            h.box(9.95, 0, .3, .5, 6.4, 3.2, i % 3 ? slate : bone, { bevel: .2 });
            h.box(10.2, 0, -3.9, .5, 4.6, 2.2, fins, { bevel: .15 });
            h.lens(9.1, 0, 7.05, .5, 1.5, .4, light(STATUS, i / 6, 2.2));
        });
    });
    // Stowed freight behind the door.
    for (const [x, y, w, h] of [[-3.1, -2.6, 4.6, 3.6], [2.6, -2.9, 5, 3], [-2.7, 2.2, 5.4, 4], [3.2, 2, 3.8, 4.6]])
        f.box(x, y, .1, w, h, 5, bone, { bevel: .3 });
    f.lens(0, 0, 1.2, .5, 9.6, .5, light(POWER, .1, 1.6, ICE));
    // Sealed power unit and a folded service mast.
    f.tube([0, 0, -9], [0, 0, -12.6], 4.6, 3.6, 8, dark);
    f.tube([0, 0, -12.6], [0, 0, -14.3], 2.4, 2.4, 8, hazard);
    f.at([6.2, 4.4, -10], [0, 0, .6], g => { g.box(0, 0, 0, 2, 2, 3, steel); g.beam([0, 0, 0], [0, 0, -5.4], .35, works); g.lens(0, 0, -5.6, .55, .55, .5, light(STROBE, 0, 3.4, RED), 1.5); });
};
const vaultDial = f => {
    f.arc(8.25, 9.35, .75, 0, TAU, 24, steel, { bevel: .2, face: works });
    for (let i = 0; i < 6; i++) f.at([], [0, 0, i * TAU / 6], g => {
        g.box(8.8, 0, .4, 2.3, 1.5, 1.7, amber, { bevel: .25 });
        g.tube([7.5, 0, .2], [6.6, 0, .2], .42, .42, 6, steel);
        g.lens(8.8, 0, 1.3, .9, .5, .16, light(STATUS, 0, 2.4));
    });
};
const vaultLeaf = f => {
    // Hinge on X at the rim. The tip reaches the middle of the bay.
    const r = 7.45, s = r * Math.tan(TAU / 12);
    f.slab([[0, -s * .97], [0, s * .97], [-r * .99, .06], [-r * .99, -.06]], -.35, .5, armour, steel);
    f.slab([[-.9, -s * .62], [-.9, s * .62], [-r * .62, .3], [-r * .62, -.3]], .5, .85, slate, steel);
    f.box(-1.1, 0, .95, .9, 3.2, .35, hazard, { bevel: 0 });
    f.box(.1, 0, 0, 1, 3.4, 1.1, dark, { bevel: .2 });
};

// Relay ---------------------------------------------------------------------
// A data spindle: battery drum, terminal collar, radiators and a gimballed
// aerial. Built upright on Y.
const upright = (f, draw) => f.at([], [-HALF, 0, 0], draw);
const relayCore = f => {
    upright(f, g => {
        g.lathe([[0, -14.6], [1.5, -14.6], [2.5, -12.4], [1.7, -11.6], [1.7, -10.6], [4.3, -9.8], [4.7, -9], [4.7, -4.6], [3.9, -3.8], [2.5, -3.4], [2.5, 3], [3.5, 3.6], [3.5, 6.2], [2.4, 7], [1.25, 7.4], [1.25, 10.2], [0, 10.2]], 12,
            [dark, throat, dark, works, steel, bone, bone, steel, dark, works, steel, navy, steel, dark, works, steel], { smooth: false });
        for (let i = 0; i < 6; i++) g.at([], [0, 0, i * TAU / 6], h => {
            h.box(4.85, 0, -6.8, .7, 1.7, 3.8, i % 2 ? slate : fins, { bevel: .15 });
            h.lens(3.55, 0, 4.9, .3, .8, 1.7, light(METER, i / 6, 2.6));
            h.glow(4, 0, 4.9, 1.15, light(METER, i / 6, 1));
        });
        // Umbilicals bridge the bearing between drum and head.
        for (let i = 0; i < 3; i++) g.at([], [0, 0, i * TAU / 3 + .3], h => {
            h.tube([3.7, 0, -4], [2.9, 0, -1], .28, .28, 6, amber); h.tube([2.9, 0, -1], [2.7, 0, 3.4], .28, .28, 6, amber);
        });
    });
    for (let i = 0; i < 3; i++) f.at([], [0, i * TAU / 3, 0], g => {
        // Radiator blades, braced off the battery drum.
        g.beam([0, -6.6, 4.4], [0, -6.6, 7], .6, works);
        g.box(0, -6.4, 10.2, .42, 6.6, 6.8, fins, { bevel: .1 });
        g.box(0, -2.9, 10.2, .7, .5, 7, steel); g.box(0, -9.9, 10.2, .7, .5, 7, steel);
        g.beam([0, -9.4, 4], [0, -9.8, 7.4], .3, dark);
        g.lens(0, -6.4, 13.75, .5, 1.2, .3, light(STROBE, i / 3, 3, i ? 0xffffff : RED), 1.1);
    });
};
const relayCollar = f => upright(f, g => {
    g.arc(3.7, 5.2, .7, 0, TAU, 20, steel, { bevel: .25, inside: dark });
    for (let i = 0; i < 4; i++) g.at([], [0, 0, i * HALF], h => {
        h.beam([5, 0, 0], [7.2, 0, 0], .5, works);
        h.box(7.9, 0, 0, 1.5, 3.1, 2.3, navy, { bevel: .3 });
        h.lens(8.72, 0, 0, .16, 2.1, .9, light(CHASE, i / 4, 2.4));
        h.box(5.3, 2.2, 0, 1, 1.2, 1, amber, { bevel: .2 });
    });
});
const relayDish = f => {
    // Points along +Z, with the bearing at the origin.
    f.box(0, 0, 0, 2.6, 2.2, 2.2, dark, { bevel: .4 });
    f.mirror(g => g.box(1.6, 0, .1, .6, 1.5, 1.5, steel));
    f.lathe([[1.1, .9], [3.3, 1.5], [4.9, 2.9], [4.6, 2.9], [3.1, 1.8], [0, 1.45]], 12, [slate, slate, steel, bone, bone], { smooth: true });
    for (let i = 0; i < 3; i++) f.at([], [0, 0, i * TAU / 3], g => g.beam([4.3, 0, 2.7], [.3, 0, 5], .16, works));
    f.tube([0, 0, 4.6], [0, 0, 5.4], .55, .4, 6, dark);
    f.lens(0, 0, 5.5, .5, .5, .35, light(STATUS, .2, 3), 1.7);
};

// Tug -------------------------------------------------------------------------
// Bluff-bowed recovery tug. The port pod is gone and its flank is open.
const tugHull = f => {
    const yellow = paint(0xd48a2c, PLATE, { metal: .3 }), tired = paint(0xa87436, BURNT, { metal: .4 });
    f.box(0, 0, -1, 13.4, 9.6, 25, yellow, { bevel: 1.6, nose: [.92, .86] });
    f.box(0, -4.6, -2, 10.2, 3, 27, slate, { bevel: .8 });
    f.box(0, .2, 13, 14.6, 8.6, 4.4, slate, { bevel: 1.2 });
    f.box(0, .2, 15.5, 11.4, 5.6, 1.4, hazard, { bevel: .3 });
    f.box(0, 5, -4, 7.4, 2.2, 13, works, { bevel: .5 });
    f.box(0, 0, 3.6, 13.9, 2.1, 3.4, hazard, { bevel: .15 });
    // Wheelhouse: brow, dark glass and one lit pane.
    f.box(0, 7.7, 7, 9.2, 5.8, 7.6, bone, { bevel: 1, nose: [.86, .88] });
    f.box(0, 10.9, 6.4, 8.4, .9, 7.6, slate, { bevel: .3 });
    const glass = paint(0x111c2a, PLATE, { metal: .85 });
    f.box(0, 8.4, 10.55, 7.6, 2.3, .9, glass, { bevel: .25 });
    f.box(0, 10.1, 10.6, 8.2, .8, 1.7, slate, { bevel: .25 });
    for (const x of [-1.3, 1.9]) f.box(x, 8.4, 11, .32, 2.4, .3, slate, { bevel: 0 });
    f.mirror(g => { g.box(4.35, 8.5, 7.8, .45, 1.9, 4, glass, { bevel: .1 }); });
    f.lens(2.85, 8.2, 11, 1.2, 1.2, .12, light(POWER, .37, 1.7, WARM));
    f.lens(4.52, 8.5, 7.2, .24, 1.2, 1.7, light(POWER, .37, 1.6, WARM));
    // Working lamps on the brow, mast and strobe.
    f.mirror((g, s) => { g.tube([3.3, 11.7, 8.6], [3.3, 11.7, 10], .8, 1, 8, dark); g.lens(3.3, 11.7, 10.06, 1.1, 1.1, .1, light(POWER, s > 0 ? .1 : .71, 2.8, WARM), 2.6); });
    f.beam([0, 11, 4], [0, 17.4, 2.4], .5, works); f.beam([-2.2, 15, 3], [2.2, 15, 3], .34, works);
    f.lens(0, 17.7, 2.3, .8, .7, .8, light(STROBE, 0, 3.6, AMBER), 2.8);
    f.lens(-2.3, 15, 3, .5, .5, .5, light(POWER, .5, 2.4, RED), 1); f.lens(2.3, 15, 3, .5, .5, .5, light(POWER, .5, 2.4, GREEN), 1);
    // Starboard drive on its outrigger.
    f.box(9.4, 0, -7, 7, 2.4, 5.4, slate, { bevel: .5 }); f.box(9.4, 0, 1, 7, 1.6, 2.6, works, { bevel: .3 });
    f.tube([15.6, 0, -13], [15.6, 0, 3.6], 4.9, 4.7, 12, yellow, { capCoat: slate });
    f.tube([15.6, 0, 3.6], [15.6, 0, 6.4], 4.7, 2.9, 12, bone, { capCoat: dark });
    f.tube([15.6, 0, -8.8], [15.6, 0, -6.4], 5.15, 5.15, 12, hazard);
    f.tube([15.6, 0, -13], [15.6, 0, -15], 3.6, 3.2, 12, dark); f.tube([15.6, 0, -15], [15.6, 0, -19.4], 3, 4.5, 12, works, { capCoat: throat, inner: .84 });
    f.box(15.6, 5, -4, 2.4, 1.2, 7.4, slate, { bevel: .3 });
    f.lens(20.4, 0, -1.6, .4, .9, 1.4, light(POWER, .5, 2.6, GREEN), 1.2);
    // The port stub: sheared spar, bent ribs, loose lines and a live ember.
    f.box(-8.6, 0, -7, 5.4, 2.4, 5.2, char, { bevel: .4 });
    f.at([-11.4, .4, -7.4], [.2, .5, -.35], g => { g.box(0, 0, 0, 3.2, 1.5, 3.6, char, { bevel: .3 }); g.beam([-1, .4, 1], [-5.6, 2.4, 2.6], .5, char); g.beam([-1, -.3, -1], [-4.4, -1.8, -2.4], .42, rust); });
    f.tube([-10.8, -.6, -5.2], [-14.6, -3.4, -4], .2, .2, 5, amber); f.tube([-14.6, -3.4, -4], [-15.6, -6.6, -6], .2, .2, 5, amber);
    f.tube([-10.8, .5, -9], [-14.2, .6, -12.6], .24, .24, 5, dark);
    f.lens(-11.6, .2, -8.9, .7, .6, .6, light(EMBER, .2, 2.4, 0xff6a24), 1.7);
    f.box(-6.75, .8, -6.6, .5, 6, 8.6, pit, { bevel: 0 });
    for (const z of [-10.2, -7.6, -5, -2.6]) f.at([-6.8, .8, z], [0, 0, z * .02], g => { g.box(0, 0, 0, 1.1, 6.6, .55, char, { bevel: .1 }); });
    f.at([-7.5, 4, -3.4], [.2, .1, .75], g => g.box(0, 0, 0, .35, 3.8, 5, tired, { bevel: .06 }));
    f.at([-7.6, -3.1, -9], [-.15, 0, -.6], g => g.box(0, 0, 0, .35, 3, 4.2, tired, { bevel: .06 }));
    f.box(-4.4, 3.2, 7.4, 4.8, 3.2, 5, tired, { bevel: .6 });
    // Main drives, winch drum and stowed line.
    f.mirror(g => { g.tube([3.3, -.6, -13], [3.3, -.6, -16], 2.5, 2.2, 10, dark); g.tube([3.3, -.6, -16], [3.3, -.6, -19.6], 2, 3.1, 10, works, { capCoat: throat, inner: .82 }); });
    f.tube([-3.6, 6.8, -8], [3.6, 6.8, -8], 2.3, 2.3, 10, paint(0x574f45, RIB, { scale: 2, turn: true })); f.mirror(g => g.tube([3.6, 6.8, -8], [4.4, 6.8, -8], 3.1, 3.1, 10, amber));
    f.tube([1.4, 8.6, -9.2], [2, 5.2, -19], .22, .22, 5, dark); f.tube([2, 5.2, -19], [-1.6, 2.6, -24.4], .22, .22, 5, dark);
    f.at([-1.6, 2.6, -25.2], [0, .4, .4], g => { g.box(0, 0, 0, 1.4, 1.4, 1.6, amber); g.arc(.7, 1.25, .3, .6, 4.9, 6, steel); });
    // Hull strip and hazard lamps.
    for (let i = 0; i < 6; i++) f.lens(6.62, 1.9, -10 + i * 2.1, .3, .5, 1.1, light(METER, i / 6, 2.4));
    f.lens(6.8, 2, -5, .1, .1, .1, light(STATUS, 0, 1), 1.8);
    f.mirror((g, s) => g.lens(6, 3.4, 14.8, .9, .7, .5, light(STATUS, s > 0 ? 0 : .5, 2.4), 1.5));
};
const tugArm = f => {
    // One side of the towing yoke, hinged at the origin and reaching +Z.
    f.tube([0, -1.8, 0], [0, 1.8, 0], 1.5, 1.5, 8, dark);
    f.box(0, 0, 4.4, 1.9, 2.4, 8.4, amber, { bevel: .4, nose: [.8, .75] });
    f.tube([1.25, .7, .8], [1.25, .7, 7], .42, .42, 6, steel);
    f.at([0, 0, 8.6], [0, -.5, 0], g => { g.box(0, 0, 1.6, 1.7, 2, 4.4, slate, { bevel: .3 }); g.box(-.5, 0, 4.1, 2.2, 5.6, 1.5, hazard, { bevel: .3 }); g.box(-.6, 0, 4.95, 1.7, 5, .4, dark, { bevel: .1 }); });
};

// Freighter -----------------------------------------------------------------
const haulerHull = f => {
    const ivory = paint(0xd6cfbd, PLATE, { metal: .25 }), blue = paint(0x2f6f8f, PLATE, { metal: .3 });
    // Spine, bay frames and freight.
    f.truss(-25, 29, 6.2, 9, works, .72, dark);
    f.tube([0, 0, -25], [0, 0, 29], 1.5, 1.5, 8, amber);
    const tones = [0xa0523a, 0x4d7b86, 0xc29a4b, 0x6c7d62, 0x8b9298, 0x38629a];
    for (let i = 0; i < 4; i++) {
        const z = -17.6 + i * 13.4;
        for (const e of [-6.5, 6.5]) f.at([0, 0, z + e], [], g => { g.box(0, 0, 0, 24.4, 1.5, 1, slate, { bevel: .2 }); g.box(0, 0, 0, 2, 21.4, 1, slate, { bevel: .2 }); });
        [[7.4, 5.6], [-7.4, 5.6], [-7.4, -5.6], [7.4, -5.6]].forEach(([x, y], k) => {
            // One berth has torn free and one container is burnt through.
            if (i === 2 && k === 0) return;
            const burnt = i === 1 && k === 0, coat = burnt ? rust : paint(tones[(i * 5 + k * 2 + (k >> 1)) % 6], RIB, { metal: .25, turn: k % 2 === 1 });
            f.at([x, y, z], burnt ? [.05, -.09, .06] : [], g => {
                g.box(0, 0, 0, 9.4, 8.8, 11.8, coat, { bevel: .3 });
                g.box(0, 0, 5.75, 9.7, 9.1, .7, burnt ? char : slate, { bevel: .15 }); g.box(0, 0, -5.75, 9.7, 9.1, .7, burnt ? char : slate, { bevel: .15 });
                if (burnt) { g.box(4.5, .6, 1, .6, 5, 5, pit, { bevel: 0 }); g.at([5.6, 3, 1], [0, 0, -.7], h => h.box(0, 0, 0, .3, 3.6, 4.8, char, { bevel: .05 })); }
            });
        });
    }
    f.glow(12.8, 6.2, -3, 2.1, light(EMBER, .6, 2, 0xff6426));
    for (const y of [3, 9.4]) f.at([8, y, 9.2], [.12, .3, .2], g => g.beam([0, 0, -5.6], [1.8, .8, 1.4], .5, char));
    // Command module: stepped decks around a wide dark bridge.
    f.box(0, 0, 31.4, 13, 12, 6, slate, { bevel: 1.2 });
    f.box(0, -1.4, 37.4, 17.6, 9.4, 8.6, ivory, { bevel: 1.6, nose: [.9, .9] });
    f.box(0, 5.2, 37, 13, 6, 7.4, ivory, { bevel: 1.3, nose: [.82, .84] });
    f.box(0, -1.2, 42.4, 12.6, 6, 2.6, slate, { bevel: .8 });
    f.box(0, -5.4, 37, 11, 2.2, 8, blue, { bevel: .5 });
    f.box(0, 1.9, 37, 18, .9, 8.8, blue, { bevel: .2 });
    const glass = paint(0x0e1826, PLATE, { metal: .85 });
    // One wrapped band of glass, raked back, with the watch lamp to one side.
    f.box(0, 5.7, 40.45, 11.2, 2.1, 1.1, glass, { bevel: .3 });
    f.mirror(g => { g.box(5.75, 5.7, 38, .5, 2, 4.6, glass, { bevel: .15 }); g.box(3.1, 5.7, 41, .3, 2.2, .3, ivory, { bevel: 0 }); });
    f.box(0, 7.25, 40.4, 11.6, .8, 2, ivory, { bevel: .25 });
    f.lens(4.4, 5.6, 41, 1.7, .9, .16, light(POWER, .37, 1.7, WARM));
    for (let i = 0; i < 3; i++) f.lens(-6.2 + i * 1.5, .2, 41.75, .9, .7, .2, light(POWER, .2 + i * .27, 1.5, WARM));
    f.mirror((g, s) => {
        for (let i = 0; i < 4; i++) g.lens(8.62, -1.2, 34.6 + i * 1.7, .3, .9, .95, light(POWER, (i * .23 + (s > 0 ? .3 : .55)) % 1, 1.2, WARM));
        g.lens(9, -4.4, 38, .4, .8, 1.3, light(POWER, .8, 2.6, s > 0 ? GREEN : RED), 1.6);
    });
    // Docking collar and cargo mast.
    f.box(2.9, -2.4, 43.8, 5.8, 5.8, 1.4, works, { bevel: .5 }); f.tube([2.9, -2.4, 44.4], [2.9, -2.4, 46.2], 2.3, 2.1, 10, steel, { capCoat: dark });
    f.box(-3.6, -2.8, 43.9, 4.6, 3.6, 1, hazard, { bevel: .2 });
    f.beam([0, 8, 35.4], [0, 16.6, 33.4], .6, works); f.beam([-3.4, 13.4, 34.2], [3.4, 13.4, 34.2], .4, works);
    f.at([2.4, 9.4, 36], [-.7, .5, 0], g => g.lathe([[0, 0], [2.4, .9], [2.2, .95], [0, .3]], 8, [slate, steel, bone]));
    f.lens(0, 17, 33.3, .9, .8, .9, light(STROBE, 0, 3.6, AMBER), 3.2);
    // Drive block with a dead port bell.
    f.box(0, 0, -29, 17, 15, 8, slate, { bevel: 1.8 });
    f.box(0, 0, -35.6, 22, 13, 9, ivory, { bevel: 1.6 }); f.box(0, 0, -34.6, 22.5, 3, 5.6, blue, { bevel: .3 });
    f.box(0, 7.4, -34.6, 9, 3, 9, works, { bevel: .6 }); f.box(0, -7.2, -34.6, 11, 2.6, 8, dark, { bevel: .5 });
    for (const x of [-7.2, 0, 7.2]) {
        const lost = x < 0;
        f.tube([x, 0, -40], [x, 0, -41.8], 2.7, 2.3, 10, dark);
        f.tube([x, 0, -41.8], [x, 0, -46.2], 2.1, 3.5, 10, lost ? rust : works, { capCoat: lost ? pit : throat, inner: .84 });
    }
    // Radiators. The upper port wing has lost its outer leaf.
    f.mirror((g, s) => {
        g.beam([10.4, 0, -33], [14.4, 0, -33], 1.2, works);
        g.box(19, 0, -33, 8.6, .6, 11, fins, { bevel: .12 }); g.box(23.6, 0, -33, .8, 1.1, 11.4, steel, { bevel: .15 });
        if (s > 0) { g.box(28, 0, -33, 7.6, .6, 11, fins, { bevel: .12 }); g.lens(32, 0, -33, .6, .7, 1.5, light(POWER, .8, 2.6, GREEN), 1.6); }
        else { g.at([25.4, -.5, -30.6], [.1, .3, -.5], h => h.box(0, 0, 0, 3.4, .4, 4.6, char, { bevel: .05 })); g.lens(24.2, 0, -33, .6, .7, 1.5, light(POWER, .8, 2.6, RED), 1.6); }
    });
    // Status strip along the spine, visible through the frames.
    for (const y of [-1, 1]) for (let i = 0; i < 8; i++) f.lens(0, y * 10.9, -24 + i * 7.1, 1.4, .3, 1.5, light(METER, i / 8, 2.5));
    f.glow(0, 11.4, 2, 2.4, light(STATUS, 0, 1)); f.glow(0, -11.4, 2, 2.4, light(STATUS, .5, 1));
};
const haulerPod = f => {
    f.box(0, 0, 0, 9.4, 8.8, 11.8, paint(0xb6552f, RIB, { metal: .25 }), { bevel: .3 });
    for (const z of [-5.75, 5.75]) f.box(0, 0, z, 9.7, 9.1, .7, slate, { bevel: .15 });
    f.at([3.2, -4.6, 5.4], [.4, 0, .5], g => g.beam([0, 0, 0], [0, -3.4, 0], .4, char));
    f.lens(0, 4.6, 0, 1.6, .3, 1.6, light(STROBE, .5, 2.8, AMBER), 1.8);
};

// Slip ------------------------------------------------------------------------
// Three field arcs around a 65 unit opening. Cipher tumblers ride the outer
// track and seat over the keys, then the paired rails light in sequence.
const ARC = 1.62;
const slipArc = f => {
    f.arc(69.4, 77.6, 4.2, -ARC / 2, ARC / 2, 14, slate, { bevel: 1.5, face: navy, inside: steel });
    f.arc(67.8, 69.6, 2.3, -ARC / 2 + .05, ARC / 2 - .05, 14, works, { bevel: .4, inside: light(STATUS, .3, 1.5) });
    f.arc(77.4, 79.4, 1.9, -ARC / 2 - .06, ARC / 2 + .06, 14, dark, { bevel: .3 });
    for (let i = 0; i < 8; i++) f.at([], [0, 0, (i - 3.5) * .19], g => {
        for (const s of [-1, 1]) {
            g.box(73.4, 0, s * 4.3, 5.8, 7.4, .9, i % 2 ? bone : steel, { bevel: .3 });
            g.lens(72, 0, s * 4.84, 1.1, 4.6, .24, light(METER, i / 8, 2.4));
            g.box(75, 0, s * 4.84, 1.1, 2.2, .3, dark, { bevel: 0 });
        }
        if (i < 7) g.at([], [0, 0, .095], h => { h.box(73, 0, 0, 9.9, 1.8, 10.3, dark, { bevel: .4 }); });
    });
    for (const s of [-1, 1]) f.at([], [0, 0, s * (ARC / 2 + .02)], g => {
        g.box(73.6, 0, 0, 10.6, 4.4, 12.4, hazard, { bevel: .9 });
        g.box(80.4, 0, 0, 3.4, 3, 6, works, { bevel: .5 });
        g.lens(83, 0, 0, 1.6, 1.4, 1.4, light(STROBE, s > 0 ? 0 : .5, 3.2), 2.9);
    });
};
const slipTumbler = f => {
    f.arc(79.8, 84.6, 5, -.115, .115, 4, amber, { bevel: 1, face: steel });
    f.arc(84.4, 86, 2.6, -.075, .075, 3, dark, { bevel: .4 });
    for (const s of [-1, 1]) for (const t of [-.066, 0, .066]) f.at([], [0, 0, t], g => g.lens(82.2, 0, s * 5.05, 2.1, 2.1, .3, light(STATUS, t * 5, 2.6)));
    f.glow(82, 0, 6.2, 3.2, light(STATUS, 0, 1)); f.glow(82, 0, -6.2, 3.2, light(STATUS, 0, 1));
};
const slipRail = f => {
    // Paired launch rails in the gaps between the arcs, clear of the bore.
    f.box(76, 0, 0, 7, 8.4, 9, slate, { bevel: 1.2 });
    f.box(71.6, 0, 0, 2.4, 5, 5, steel, { bevel: .5 });
    for (const s of [-1, 1]) {
        f.at([0, 0, 0], s < 0 ? [Math.PI, 0, 0] : [], g => {
            for (const y of [-2.5, 2.5]) g.box(74.6, y, 17, 2.4, 1.5, 28, works, { bevel: .35 });
            for (let i = 0; i < 4; i++) g.box(75.8, 0, 8 + i * 7, 1.8, 6.8, 1.4, i === 3 ? hazard : dark, { bevel: .2 });
            for (let i = 0; i < 6; i++) g.lens(73.25, 0, 6.6 + i * 4.4, .5, 2, 1.5, light(CHASE, 1 - i / 6, 2.8));
            g.glow(72.8, 0, 30, 2.5, light(CHASE, .1, 1));
        });
    }
};
const slipRim = () => {
    const quads = [], steps = 72;
    for (let i = 0; i < steps; i++) {
        const t0 = i / steps, t1 = (i + 1) / steps;
        const at = (t, r, v) => [Math.cos(t * TAU) * r, Math.sin(t * TAU) * r, 0, t, v];
        quads.push([at(t0, 50, 0), at(t1, 50, 0), at(t1, 67.6, 1), at(t0, 67.6, 1)]);
    }
    return fieldSheet(RIM, quads);
};

// Gate ------------------------------------------------------------------------
// Slim emitters behind the eight marks of the projected course gate.
const gatePylon = f => {
    f.box(130.5, 0, 0, 11, 7.4, 8.4, slate, { bevel: 1.4 });
    f.box(139.4, 0, 0, 8.4, 4.8, 5.8, works, { bevel: .8 });
    f.box(131, 0, 0, 5, 8.2, 9.2, bone, { bevel: .8 });
    f.box(146, 0, 0, 6.4, 1.3, 9.6, navy, { bevel: .3 });
    for (const s of [-1, 1]) {
        f.box(131.6, s * 5.6, 0, 7, 3.4, 5, dark, { bevel: .6 });
        f.box(140.4, s * 4.5, 0, 9.4, .5, 6.8, fins, { bevel: .1 });
        f.lens(131, 0, s * 4.7, 2.6, 5, .3, light(STATUS, 0, 2.3));
        for (let i = 0; i < 4; i++) f.lens(136.6 + i * 2.1, 0, s * 3, 1.1, 2, .3, light(METER, i / 4, 2.2));
    }
    f.lens(150, 0, 0, 1.4, 1.4, 1.4, light(STROBE, .5, 3.2), 4.2);
};
const gateJaw = f => {
    // Slides in towards the aperture line as the ring charges.
    f.mirrorY(g => { g.box(124.6, 2.5, 0, 8, 1.7, 6.2, steel, { bevel: .4 }); g.box(120.9, 1.6, 0, 1.8, 2.4, 6.6, amber, { bevel: .4 }); });
    f.box(123, 0, 0, 3.4, 3.2, 3.4, dark, { bevel: .5 });
    f.lens(120.9, 0, 0, .8, 1.3, 4.4, light(STATUS, .15, 3.2), 0);
    f.glow(120.6, 0, 0, 4.2, light(STATUS, .15, 1));
};
const gateRail = f => {
    f.arc(134.2, 136, .9, 0, TAU / 8, 8, works, { bevel: .25, face: steel });
    f.arc(127.4, 128.2, .4, 0, TAU / 8, 8, dark);
    for (let i = 1; i < 6; i++) f.at([], [0, 0, i * TAU / 48], g => {
        g.box(131.6, 0, 0, 7.4, .6, .8, dark, { bevel: .1 });
        for (const s of [-1, 1]) g.lens(135.1, 0, s * 1, .9, 1.7, .26, light(CHASE, i / 6, 2.6));
    });
};

// Decoy ------------------------------------------------------------------------
const decoyBody = f => {
    f.tube([0, 0, -1.3], [0, 0, 1], .5, .5, 8, slate); f.tube([0, 0, .3], [0, 0, .7], .57, .57, 8, hazard);
    f.tube([0, 0, 1], [0, 0, 1.5], .42, .16, 8, bone); f.tube([0, 0, -1.3], [0, 0, -1.7], .3, .44, 8, dark);
    f.lens(0, 0, 1.62, .3, .3, .3, light(STATUS, 0, 3), .95);
    for (let i = 0; i < 4; i++) f.at([], [0, 0, i * HALF], g => {
        // Crumpled reflector petals on sprung stays.
        g.beam([.4, 0, -.7], [1.05, 0, -.2], .09, works);
        g.at([1.35, 0, -.1], [0, .5, .12], h => { h.box(0, 0, 0, 1.3, .06, 1.9, foil, { bevel: 0 }); h.box(.2, .3, 0, .06, .62, 1.5, foil, { bevel: 0 }); });
        g.lens(2, 0, .1, .14, .14, .3, light(CHASE, i / 4, 3), .4);
    });
};

// Light sheets --------------------------------------------------------------
const column = (mode, base, tip, height) => () => {
    const quads = [];
    for (let i = 0; i < 3; i++) {
        const c = Math.cos(i * Math.PI / 3), s = Math.sin(i * Math.PI / 3), at = (r, y, u, v) => [c * r, y, s * r, u, v];
        quads.push([at(-base, 0, 0, 0), at(base, 0, 1, 0), at(tip, height, 1, 1), at(-tip, height, 0, 1)]);
    }
    return fieldSheet(mode, quads);
};
const disc = r => () => fieldSheet(BAY, [[[-r, -r, 0, 0, 0], [r, -r, 0, 1, 0], [r, r, 0, 1, 1], [-r, r, 0, 0, 1]]]);

// Poses ------------------------------------------------------------------------
// `v` holds eased state: open, work and power run 0 to 1, progress follows the
// caller, turn is a phase that runs faster while the object is worked on.
// put(part, x, y, z, rx, ry, rz, scale, reveal) adds one instance.

const PALLET_FLIGHT = 2.6;
const palletPose = (v, put, spark) => {
    put('sled');
    const spread = 1.92 + v.open * .55;
    for (let i = 0; i < 4; i++) {
        const x = i === 0 || i === 3 ? 1 : -1, y = i < 2 ? 1 : -1;
        put('crate', x * spread, y * spread, v.open * (i % 2 ? .55 : -.4), 0, 0, i * HALF);
    }
    for (let i = 0; i < 4; i++) {
        const angle = i * HALF, age = v.time - v.released[i];
        if (v.released[i] === Infinity) {
            // The jaw being cut shudders in its seat.
            const next = Math.max(0, Math.min(1, v.progress * 4 - i)), shake = v.work * next * .1;
            put('clamp', Math.cos(angle) * shake * Math.sin(v.time * 47), Math.sin(angle) * shake * Math.sin(v.time * 39), 0, 0, 0, angle);
        } else if (age < PALLET_FLIGHT) {
            const out = age * 7.5, c = Math.cos(angle), s = Math.sin(angle), side = i % 2 ? 1 : -1;
            put('clamp', c * out, s * out, side * age * 2.4, 0, 0, angle + side * age * .9, 1, 1 - smoothstep(age, 1.5, PALLET_FLIGHT));
            if (age < .9) for (let k = 0; k < 6; k++) {
                const t = k * 2.1 + i, reach = 5.5 + age * (13 + k * 3);
                spark(c * reach - s * Math.sin(t) * age * 14, s * reach + c * Math.sin(t) * age * 14, Math.cos(t) * age * 15, .9 * (1 - age / .9), 1 - age / .9);
            }
        }
    }
};
const vaultPose = (v, put) => {
    put('body');
    // Three quarter-turns throw the bolts before the leaves let go.
    const thrown = v.work * v.progress, turn = Math.max(v.open, thrown) * TAU * .75;
    put('dial', 0, 0, 7.5 + Math.min(1, v.open * 3) * .5, 0, 0, turn);
    const swing = smoothstep(v.open, .15, 1) * 1.95;
    for (let i = 0; i < 6; i++) {
        const t = (i + .5) * TAU / 6;
        put('leaf', Math.cos(t) * 7.5, Math.sin(t) * 7.5, 7.1 + smoothstep(v.open, .1, .4) * 1.5, 0, swing, t);
    }
    if (v.open > .1) put('bay', 0, 0, 4.4, 0, 0, 0, 1, v.open);
};
const relayPose = (v, put) => {
    put('core');
    put('collar', 0, 1.2, 0, 0, v.turn * .5, 0);
    put('collar', 0, -1.7, 0, 0, -v.turn * .38 + .4, 0);
    // The mast is the only part that follows the pilot.
    put('dish', 0, 11.4, 0, -v.lookPitch, v.lookYaw, 0);
    const send = Math.max(v.open, v.work * .55);
    if (send > .02) { put('beam', 0, 8.8, 0, 0, v.turn * .2, 0, 1, send); }
};
const tugPose = (v, put) => {
    put('hull');
    // The yoke opens under power and hangs unevenly without it.
    const reach = v.power * .22 + v.open * .22;
    put('arm', 7.4, -.4, 14.8, 0, .1 + reach, 0);
    put('arm', -7.4, -.4, 14.8, .16 * (1 - v.power), .1 + reach + .38 * (1 - v.power), Math.PI);
    if (v.open > .02) {
        put('plume', 15.6, 0, -18.6, -HALF, 0, 0, .9 * v.open + .1, v.open);
        put('plume', 3.3, -.6, -19, -HALF, 0, 0, .62 * v.open + .1, v.open);
        put('plume', -3.3, -.6, -19, -HALF, 0, 0, .62 * v.open + .1, v.open);
    }
};
const freighterPose = (v, put) => {
    put('hull');
    // The torn container floats on its last strap and is hauled in on repair.
    const loose = 1 - v.open, t = v.time * .21 + v.seed;
    put('pod', 7.4 + loose * (6.2 + Math.sin(t) * .5), 5.6 + loose * (4.4 + Math.cos(t * .8) * .5), 9.2 + loose * 1.6,
        loose * (.34 + Math.sin(t * .7) * .05), loose * .42, loose * (.3 + Math.cos(t) * .05));
    if (v.open > .02) for (const x of [0, 7.2]) put('plume', x, 0, -45.4, -HALF, 0, 0, .74 * v.open + .1, v.open);
};
const slipPose = (v, put) => {
    // Cold arcs lean away from the opening. They lock flat before launch.
    const lean = .3 * (1 - Math.max(v.open, v.power));
    for (let i = 0; i < 3; i++) {
        const t = i * TAU / 3 + HALF;
        put('arc', 0, 0, 0, 0, lean, t, 1, 1, 72);
        put('rail', 0, 0, 0, 0, 0, t + TAU / 6);
        for (const s of [-1, 1]) {
            // Seat each tumbler in turn. The rest keep hunting along the track.
            const k = i * 2 + (s > 0 ? 1 : 0), seated = Math.max(v.open, smoothstep(v.progress * v.work, k / 6, (k + 1) / 6));
            const hunt = Math.sin(v.turn * .5 + k * 1.9) * .24;
            put('tumbler', 0, 0, 0, 0, lean, t, 1, 1, 72, s * .38 + hunt * (1 - seated));
        }
    }
    const field = Math.max(v.open, v.work * (.3 + .35 * v.progress));
    if (field > .02) put('rim', 0, 0, 0, 0, 0, 0, 1, field);
};
const gatePose = (v, put) => {
    const drawn = Math.max(v.open, v.work * (.35 + .65 * v.progress));
    for (let i = 0; i < 8; i++) {
        const t = i * TAU / 8, back = (1 - drawn) * 4.6;
        put('rail', 0, 0, 0, 0, 0, t);
        put('pylon', 0, 0, 0, 0, 0, t);
        put('jaw', Math.cos(t) * back, Math.sin(t) * back, 0, 0, 0, t);
    }
};

const CYAN = 0x49bdff, CHARGE = 0xffae38, EXIT = 0x45ff95, SHUT = 0xff5140;
const common = { working: CHARGE, open: EXIT, closed: SHUT };
// ink: signal colour per state. power: how much of its own supply still runs
// while it is idle. scale fits the solid to its hit sphere.
export const MODELS = {
    pallet: { scale: 1.05, ink: { ...common, idle: CHARGE }, power: 1, spin: .05, pose: palletPose,
        parts: { sled: [palletSled, 2.4], crate: [palletCrate, 3], clamp: [palletClamp, 2] } },
    vault: { scale: 0.96, ink: { ...common, idle: 0xff7848 }, power: 0, wander: .03, face: true, pose: vaultPose,
        parts: { body: [vaultBody, 3], dial: [vaultDial, 2], leaf: [vaultLeaf, 2.2] }, fields: { bay: disc(7.4) } },
    relay: { scale: 0.94, ink: { ...common, idle: CYAN }, power: .6, wander: .05, turn: [.35, 2.6, .9], look: 11.4, pose: relayPose,
        parts: { core: [relayCore, 2.4], collar: [relayCollar, 2], dish: [relayDish, 2] }, fields: { beam: column(COLUMN, 1.5, 6.5, 92) } },
    tug: { scale: 1.03, ink: { ...common, idle: 0xffa03a }, power: .42, wander: .07, list: .22, pose: tugPose,
        parts: { hull: [tugHull, 4], arm: [tugArm, 3] }, fields: { plume: column(PLUME, 3.6, 1.2, 26) } },
    freighter: { scale: 0.96, ink: { ...common, idle: 0xffc35c }, power: .36, wander: .035, list: .14, pose: freighterPose,
        parts: { hull: [haulerHull, 6], pod: [haulerPod, 4] }, fields: { plume: column(PLUME, 3.6, 1.2, 26) } },
    slip: { ink: { ...common, idle: 0xa996ff }, power: 0, ring: true, turn: [.35, 1.7, 0], pose: slipPose,
        parts: { arc: [slipArc, 9], tumbler: [slipTumbler, 6], rail: [slipRail, 8] }, fields: { rim: slipRim } },
    gate: { ink: { ...common, idle: CYAN }, power: 0, ring: true, pose: gatePose,
        parts: { pylon: [gatePylon, 6], jaw: [gateJaw, 5], rail: [gateRail, 9] } },
    decoy: { ink: { ...common, idle: 0x86ecff }, power: 1, spin: .9, pose: (v, put) => put('body', 0, 0, 0, 0, 0, v.time * 3.1),
        parts: { body: [decoyBody, 1] } },
    ...ENCOUNTERS,
};

// Built once per page. The arrays are plain data, so every flight can wrap
// them in its own GPU buffers.
const built = new Map();
// Every part ends a step, so preparation can hand the thread back in between.
// A part that outlasts the budget is paused and resumed. Large drawings are
// generators, so they can stop halfway too.
const SLICE = 5; // Milliseconds.
export function* buildModel(kind, model = MODELS[kind]) {
    const { parts, fields = {} } = model, solids = {};
    let started = performance.now();
    for (const [name, [draw, cell]] of Object.entries(parts)) {
        const forge = new Forge(kind + name, cell), drawing = draw(forge);
        if (drawing?.next) while (!drawing.next().done) if (performance.now() - started > SLICE) { yield; started = performance.now(); }
        for (const steps = forge.bakeSteps(); ;) {
            const { done, value } = steps.next();
            if (done) { solids[name] = value; break; }
            if (performance.now() - started > SLICE) { yield; started = performance.now(); }
        }
        yield;
        started = performance.now();
    }
    const sheets = {};
    for (const [name, make] of Object.entries(fields)) sheets[name] = make();
    if (!built.has(kind)) built.set(kind, { solids, fields: sheets });
}
export const modelReady = kind => built.has(kind);
export function driftModel(kind, model) {
    if (!built.has(kind)) for (const _ of buildModel(kind, model));
    return built.get(kind);
}
