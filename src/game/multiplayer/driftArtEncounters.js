import { BAY_TRAVEL } from './driftBayShape.js';
// The rarer finds in The Drift: a survivor pod, a sentry gun, a salvager who
// got here first and a hidden bay behind sliding armour. Same frame and units
// as driftArtModels.js.
import {
    BURNT, CHASE, EMBER, FIN, HAZARD, MACHINE, METER, PLATE, POWER, RIB, STATUS, STROBE, light, paint,
} from './driftArtKit.js';

const TAU = Math.PI * 2, HALF = Math.PI / 2;
const steel = paint(0x8593a0), slate = paint(0x4c5b6e), dark = paint(0x232c38, MACHINE, { metal: .7 });
const works = paint(0x76828d, MACHINE, { metal: .7 }), bone = paint(0xcfc9b8), hazard = paint(0xf0a52c, HAZARD, { metal: .2 });
const amber = paint(0xe79a24, PLATE, { metal: .25 }), rust = paint(0x9b5636, BURNT, { metal: .5 }), char = paint(0x655c58, BURNT, { metal: .55 });
const fins = paint(0x6d8296, FIN, { metal: .6 }), pit = paint(0x0b0f15, MACHINE, { metal: .3 }), glass = paint(0x111c2a, PLATE, { metal: .85 });
const GREEN = 0x46ff94, RED = 0xff3d2e, WARM = 0xffd79a, HOT = 0xff6a24;

// Pod -----------------------------------------------------------------------
// A stubby lifeboat. The hatch is on +X and the medical beacon stands on top.
const podHull = f => {
    const orange = paint(0xd9622b, PLATE, { metal: .2 }), mint = paint(0x3fae76, PLATE, { metal: .2 });
    f.lathe([[0, -8.4], [4.4, -8.4], [6.1, -7], [5.6, -5.4], [5.9, -4.2], [5.9, -1.4], [5.9, 1.6], [5.7, 4], [4.2, 7.2], [2.5, 8.8], [0, 9.2]], 10,
        [char, rust, char, dark, bone, orange, bone, bone, orange, slate]);
    // Nose port. Someone is home while it's lit.
    f.tube([0, 0, 8.6], [0, 0, 9.7], 2, 1.8, 10, steel, { capCoat: dark });
    f.lens(0, 0, 9.76, 1.9, 1.9, .16, light(POWER, .1, 2, WARM), 1.7);
    f.box(0, 0, 9.9, .28, 2.6, .24, steel, { bevel: 0 });
    // Longerons with a cold-gas cluster on every shoulder.
    for (let i = 0; i < 4; i++) f.at([], [0, 0, HALF / 2 + i * HALF], g => {
        g.box(6, 0, -1, .9, 1.5, 11.4, slate, { bevel: .2 });
        g.box(6.7, 0, 4.2, 1.7, 2.1, 2.4, works, { bevel: .3 });
        g.tube([7.4, 0, 4.2], [8.4, 0, 4.6], .4, .65, 6, dark);
        g.tube([6.7, .9, 4.2], [6.7, 1.9, 4.2], .35, .55, 6, dark);
        g.tube([6.4, 0, -6.4], [6.4, 0, -8.7], .75, 1.05, 8, works, { capCoat: pit });
    });
    // Beacon mast on +Y with whips to either side.
    f.box(0, 6.2, -1.2, 3.4, 1.5, 4.2, slate, { bevel: .35 });
    f.tube([0, 6.6, -1.2], [0, 8.9, -1.2], .85, .6, 8, works);
    f.tube([0, 8.9, -1.2], [0, 9.4, -1.2], 1.5, 1.5, 8, slate);
    f.tube([0, 9.4, -1.2], [0, 11.3, -1.2], 1, .8, 8, light(POWER, .1, 2.6, GREEN));
    f.tube([0, 11.3, -1.2], [0, 11.8, -1.2], 1.25, .8, 8, slate);
    f.glow(0, 10.4, -1.2, 6.5, light(STROBE, .1, 1, GREEN));
    f.glow(0, 10.4, -1.2, 3.2, light(POWER, .1, 1, GREEN));
    f.mirror(g => { g.beam([1.3, 6.8, -2.6], [4.2, 11.4, -4], .16, steel); g.lens(4.2, 11.4, -4, .4, .4, .4, light(STATUS, .4, 2.2), .6); });
    // A green cross on the blind side, and a band of status lamps.
    f.at([-5.95, 0, .1], [], g => { g.box(0, 0, 0, .5, 1.3, 4, mint, { bevel: 0 }); g.box(0, 0, 0, .5, 4, 1.3, mint, { bevel: 0 }); });
    for (let i = 0; i < 5; i++) f.at([], [0, 0, Math.PI * .7 + i * .3], g => g.lens(5.75, 0, -4.8, .3, .8, .6, light(STATUS, i / 5, 2.2)));
    // Door frame around a recess. Two empty couches and a slack harness.
    f.box(5, 0, .2, .5, 5.8, 6, pit, { bevel: 0 });
    f.mirrorY(g => g.box(5.9, 3.2, .2, 2.5, 1, 7.6, steel, { bevel: .2 }));
    for (const s of [-1, 1]) {
        f.box(5.9, 0, .2 + s * 3.4, 2.5, 5.6, .9, steel, { bevel: .2 });
        f.box(5.4, -.3, .2 + s * 1.4, .7, 3.6, 1.9, orange, { bevel: .25 }); f.box(5.6, 1.9, .2 + s * 1.4, .6, .9, 1.3, bone, { bevel: .2 });
        f.beam([5.8, 1.2, .2 + s * .9], [6, -1.7, .2 + s * 1.8], .18, dark);
    }
    f.lens(5.6, 2.6, .2, .3, .25, 4, light(POWER, .6, 1.6, WARM));
    for (let i = 0; i < 4; i++) f.lens(7.2, 3.2, -2.3 + i * 1.65, .16, .5, 1, light(METER, i / 4, 2.4));
    f.box(6.9, -4.4, .2, 2.6, .4, 3.2, hazard, { bevel: .1 });
    // Torn umbilical from the ship it left.
    f.tube([-2, -2.6, -8.2], [-4, -4.4, -10], .35, .3, 6, amber); f.tube([-4, -4.4, -10], [-3.4, -7, -10], .3, .2, 6, amber);
};
// Hinged at the origin along Y, closing towards -Z.
const podHatch = f => {
    f.box(0, 0, -3.05, .6, 5.5, 6, bone, { bevel: .2 }); f.box(.34, 0, -3.05, .3, 3.9, 4.3, paint(0xd9622b), { bevel: .1 });
    f.tube([0, -2.5, 0], [0, 2.5, 0], .45, .45, 6, dark);
    f.box(.6, .9, -3.05, .3, 1.2, 1.9, glass, { bevel: .1 }); f.at([.66, -1, -4], [.5, 0, 0], g => g.box(0, 0, 0, .3, .35, 2, hazard, { bevel: 0 }));
};
const podPose = (v, put) => {
    put('hull');
    put('hatch', 7, 0, 3.2, 0, v.open * 2.15, 0);
};

// Sentry ----------------------------------------------------------------------
// Looks along +Z. The armour is shared by the live gun and its burnt shell.
const sentryBody = burnt => f => {
    const plate = burnt ? char : paint(0x5d6872), cheek = burnt ? rust : paint(0x9a3b30, PLATE, { metal: .3 }), trim = burnt ? char : steel, blade = burnt ? char : fins;
    f.lathe([[0, -8], [3.4, -8], [4.8, -6.4], [4.8, -3.4], [6.1, -2.4], [6.1, 3], [5, 5.4], [3.6, 6.2], [3.4, 5.6], [0, 5.6]], 8,
        [dark, works, dark, trim, plate, plate, trim, dark, pit]);
    // Scanner eye behind a split brow.
    f.tube([0, 0, 5.4], [0, 0, 7.2], 2.5, 2.1, 10, dark, { capCoat: pit });
    if (burnt) { f.at([.8, -.4, 7.2], [.4, .5, 0], g => g.box(0, 0, 0, 2.6, .3, 1.8, char)); f.lens(-.7, .6, 7.2, .9, .7, .3, light(EMBER, .3, 2, HOT), 1.8); }
    else { f.tube([0, 0, 7.2], [0, 0, 7.6], 1.5, 1.1, 10, light(STATUS, .2, 3.4)); f.glow(0, 0, 8, 4.6, light(STATUS, .2, 1)); }
    f.box(0, 3.6, 5.6, 6.4, 1.6, 3.2, trim, { bevel: .4 }); if (!burnt) f.box(0, -3.6, 5.6, 6.4, 1.6, 3.2, trim, { bevel: .4 });
    // Trunnions carry the guns.
    f.mirror((g, s) => {
        g.box(6.6, 0, 0, 3, 3.4, 5, works, { bevel: .4 });
        if (!burnt || s > 0) { g.box(4.3, 4.4, .4, 4.6, 1.2, 7, cheek, { bevel: .35 }); g.box(4.3, -4.4, .4, 4.6, 1.2, 7, cheek, { bevel: .35 }); }
    });
    // Three radiator vanes stand off the reactor. One is a stump when burnt.
    for (let i = 0; i < 3; i++) f.at([], [0, 0, HALF + i * TAU / 3], g => {
        g.beam([3.4, 0, -6.2], [7.4, 0, -8], .9, works);
        if (burnt && i === 1) { g.at([8.2, .4, -8], [.3, .6, .5], h => h.box(0, 0, 0, 2.6, .5, 4, char, { bevel: .05 })); return; }
        g.box(9.6, 0, -8.4, 6, .55, 6.6, blade, { bevel: .1 }); g.box(12.8, 0, -8.4, .7, 1, 7, trim, { bevel: .15 });
        if (!burnt) { g.lens(13.2, 0, -5.4, .3, .7, 1, light(STROBE, i / 3, 3.2, RED), 1.7); for (let k = 0; k < 4; k++) g.lens(7.6 + k * 1.3, .4, -5.6, .8, .3, .5, light(METER, (i * 4 + k) / 12, 2.4)); }
    });
    f.tube([0, 0, -8], [0, 0, -10.6], 2.7, 2.1, 8, burnt ? rust : hazard, { capCoat: dark });
    if (!burnt) return;
    // Blown reactor side: open ribs, loose line and what still burns inside.
    f.box(-5.5, 1.4, -.4, 1.6, 4.6, 5, pit, { bevel: 0 });
    for (const z of [-2.2, -.2, 1.8]) f.at([-6.4, 1.6, z], [0, 0, .24 + z * .06], g => g.box(0, 0, 0, .5, 5.4, .5, char, { bevel: .08 }));
    f.at([-7.8, 4.8, .8], [.3, .2, .9], g => g.box(0, 0, 0, .5, 4.6, 6, rust, { bevel: .08 }));
    f.tube([-6, -.8, 1], [-9.6, -3.2, 2.6], .24, .2, 5, amber); f.tube([-9.6, -3.2, 2.6], [-9.2, -5.6, 4.4], .2, .16, 5, amber);
    f.lens(-6.35, 1.1, .8, .3, 1.5, .8, light(EMBER, .7, 2.2, HOT), 2);
};
// One gun on +X, turning about the trunnion.
const sentryGun = burnt => f => {
    const shell = burnt ? char : slate, cheek = burnt ? rust : paint(0x9a3b30, PLATE, { metal: .3 });
    f.box(8.9, 0, .4, 3, 4.4, 8, shell, { bevel: .6, nose: [.9, .8] });
    f.box(10.5, 0, -.6, .7, 3, 4.6, cheek, { bevel: .2 });
    f.tube([8.8, 0, 4], [8.8, 0, 12.2], .95, .8, 8, works); f.tube([8.8, 0, 6.4], [8.8, 0, 9], 1.3, 1.3, 8, dark);
    f.tube([8.8, 0, 12.2], [8.8, 0, 13.2], 1.2, 1.2, 8, burnt ? char : steel, { capCoat: pit });
    f.box(8.9, 2.5, -1.4, 1.8, 1, 4, burnt ? rust : amber, { bevel: .2 });
};
// The warning ring rides a bearing just behind the guns.
const sentryRing = f => {
    f.arc(11.2, 12.8, .8, 0, TAU, 24, slate, { bevel: .25, face: dark });
    for (let i = 0; i < 12; i++) f.at([], [0, 0, i * TAU / 12], g => {
        for (const s of [-1, 1]) g.lens(12, 0, s * .86, 1, 2.5, .24, light(CHASE, i / 6, 3.2));
        if (i % 2) return;
        g.lens(12.9, 0, 0, .3, 2, .9, light(CHASE, i / 6, 2.8)); g.glow(12.4, 0, 1.2, 1.6, light(CHASE, i / 6, 1));
    });
    for (let i = 0; i < 3; i++) f.at([], [0, 0, i * TAU / 3 + .26], g => {
        // Proximity heads, each with its own red flasher.
        g.box(12.9, 0, 0, 2.6, 2.3, 3, hazard, { bevel: .4 }); g.beam([5.6, 0, -2.6], [11.6, 0, -.6], .5, works);
        g.lens(14.3, 0, 0, .4, 1.1, 1.3, light(STROBE, i / 3, 3.4, RED), 2.2);
    });
};
// What is left of it: two bowed lengths with a gap where the reactor blew.
const sentryHoop = f => {
    f.arc(11.2, 12.8, .8, -2.1, 1.1, 12, char, { bevel: .25 });
    f.at([-.8, .9, -.6], [.12, .1, 0], g => g.arc(11.2, 12.8, .8, 1.5, 2.7, 5, rust, { bevel: .25 }));
    for (const t of [-1.3, .8]) f.at([], [0, 0, t], g => { g.box(12.9, 0, 0, 2.6, 2.3, 3, char, { bevel: .4 }); g.beam([5.6, 0, -2.6], [11.6, 0, -.6], .5, char); });
    for (const t of [-1.8, -.7, .1]) f.at([], [0, 0, t], g => { for (const s of [-1, 1]) g.box(12, 0, s * .8, 1, 2.5, .2, pit, { bevel: 0 }); });
};
const sentryPose = (v, put) => {
    const alive = 1 - v.open;
    if (alive > .01) put('body', 0, 0, 0, 0, 0, 0, 1, alive);
    if (v.open > .01) put('husk', 0, 0, 0, 0, 0, 0, 1, v.open);
    // Unpowered guns sag, a burnt mount drops one clean off its line.
    const slack = 1 - v.power, back = -1.4 * slack, drop = .3 * slack;
    if (alive > .01) {
        put('gun', 0, 0, back, drop, 0, 0, 1, alive);
        put('gun', 0, 0, back, -drop, 0, Math.PI, 1, alive);
        put('ring', 0, 0, -.8, 0, 0, v.turn, 1, alive);
    }
    if (v.open > .01) {
        put('barrel', 0, 0, back, drop + .22 * v.open, 0, 0, 1, v.open);
        put('barrel', 0, 0, back, .1 * v.open - drop, v.open * .16, Math.PI, 1, v.open);
        put('hoop', v.open * .5, -v.open * .4, -.8, v.open * .16, v.open * -.12, v.turn, 1, v.open);
    }
};

// Wreckage --------------------------------------------------------------------
// A salvage skiff that was cut open from outside. Bow towards +Z.
const livery = paint(0x4f8073, PLATE, { metal: .3 }), faded = paint(0x4a6a60, BURNT, { metal: .4 });
const wreckHull = f => {
    // Stern: engine block, one good bell and one split.
    f.box(0, 0, -14.5, 14.5, 8.8, 12, livery, { bevel: 1.4 }); f.box(0, -4.6, -14.5, 9.6, 2, 10.6, slate, { bevel: .5 });
    f.box(0, .4, -11.6, 14.9, 1.8, 3, hazard, { bevel: .1 });
    f.tube([3.9, 0, -20], [3.9, 0, -22], 2.4, 2, 10, dark); f.tube([3.9, 0, -22], [3.9, 0, -25.4], 1.9, 2.9, 10, works, { capCoat: pit });
    f.at([-3.9, 0, -20.2], [.25, -.4, 0], g => { g.tube([0, 0, 0], [0, 0, -2], 2.4, 2, 10, char); g.lathe([[2.9, -4.6], [1.9, -2]], 10, char); g.at([1.6, 1.9, -4.4], [.7, .2, .4], h => h.box(0, 0, 0, 1.8, .3, 2.6, rust, { bevel: 0 })); });
    f.box(8.9, .4, -15, 3.6, 5, 9, slate, { bevel: .7 }); f.box(10.9, .4, -15, .5, 3.4, 6.6, fins, { bevel: .1 });
    // The port flank was opened with a cutter. The edge is straight and clean.
    f.box(-7.1, .3, -14.6, .7, 5.6, 7.4, pit, { bevel: 0 });
    for (const z of [-17, -14.6, -12.2]) f.box(-7.25, .3, z, .7, 5.6, .4, char, { bevel: .08 });
    f.at([-10.4, -1.4, -13], [.2, .35, -.5], g => { g.box(0, 0, 0, .5, 5.2, 6.8, faded, { bevel: .06 }); g.box(.3, 0, 0, .2, 4.4, 6, works, { bevel: 0 }); });
    // Waist: the skin is gone, the keel and three hoops are left.
    f.at([], [], g => g.truss(-9, 5, 3, 4, char, .5, works));
    for (const [z, r, tilt] of [[-6.4, 1, .04], [-2.8, .96, -.06], [.8, .9, .12]]) f.at([0, 0, z], [tilt, tilt, tilt * .8], g => g.arc(5.4 * r, 6.2 * r, .45, z > 0 ? .4 : -.5, z > 0 ? 3.9 : 4.3, 10, char, { bevel: .1 }));
    f.tube([2, 1.4, -8.6], [4.6, 3.2, -3], .3, .3, 5, amber); f.tube([4.6, 3.2, -3], [2.6, 2.4, 5], .3, .3, 5, amber);
    f.tube([-1.6, -1.6, -8.4], [-4.4, -4.6, -3], .24, .24, 5, dark); f.tube([-4.4, -4.6, -3], [-3.4, -8.4, -.6], .24, .2, 5, dark);
    // Bow section, knocked askew. Cabin glass is out.
    f.at([1, .5, 9], [.1, -.17, .16], g => {
        g.box(0, 0, 0, 12, 7.8, 9, livery, { bevel: 1.2, nose: [.88, .84] }); g.box(0, -.6, 4.9, 9.4, 5, 2, slate, { bevel: .5 }); g.box(0, 0, -4.6, 9.6, 6.2, .5, pit, { bevel: 0 });
        g.box(-1.6, 5.2, .6, 6.4, 3.8, 5.8, bone, { bevel: .8, nose: [.86, .84] }); g.box(-1.6, 7.3, .2, 6, .6, 5.4, slate, { bevel: .2 });
        g.box(-1.6, 5.3, 3.5, 4.8, 2, .4, pit, { bevel: 0 });
        g.at([-2.6, 5, 3.8], [0, 0, .5], h => h.box(0, 0, 0, 1.3, 1, .14, glass, { bevel: 0 })); g.at([.1, 5.6, 3.8], [0, 0, -.4], h => h.box(0, 0, 0, .7, 1.4, .14, glass, { bevel: 0 }));
        g.beam([1.8, 7, -1], [3.6, 10.6, -3.4], .3, char);
        // Shot holes stitched across the shoulder.
        for (let i = 0; i < 5; i++) g.tube([1.5 + i * .85, 3.7, -2.6 + i * 1.1], [1.5 + i * .85, 4.02, -2.6 + i * 1.1], .75, .5, 6, char, { capCoat: pit });
        // Port prong whole, starboard prong sheared, chin prong folded back.
        g.at([-4.8, -.4, 4.6], [0, -.16, 0], h => { h.tube([0, -1.4, 0], [0, 1.4, 0], 1.5, 1.5, 8, dark); h.box(0, 0, 4, 1.8, 2.2, 7.6, amber, { bevel: .35, nose: [.85, .8] });
            h.tube([-1.2, .5, .6], [-1.2, .5, 6], .36, .36, 6, steel); h.at([0, 0, 7.6], [0, .5, 0], k => { k.box(0, 0, 2, 1.5, 1.8, 4.6, slate, { bevel: .3 }); k.box(.4, 0, 4.4, 1.7, 3.8, 1.2, hazard, { bevel: .25 }); }); });
        g.at([4.8, -.4, 4.6], [.1, .2, 0], h => { h.tube([0, -1.4, 0], [0, 1.4, 0], 1.5, 1.5, 8, dark); h.box(0, 0, 2.2, 1.8, 2.2, 4, amber, { bevel: .35 });
            h.at([.2, .3, 4.6], [.3, .2, .4], k => k.box(0, 0, 0, 1.2, 1.5, 1.6, char, { bevel: .1 })); h.beam([.4, .4, 4], [1.6, 1.4, 6.4], .24, char); h.beam([-.4, -.5, 4], [-.6, -1.8, 5.8], .2, rust); });
        g.at([0, -4, 2.6], [1.15, .2, 0], h => { h.box(0, 0, 3.2, 1.7, 1.7, 6.4, amber, { bevel: .3 }); h.at([0, 0, 6.4], [.9, 0, 0], k => k.box(0, 0, 1.6, 1.4, 1.5, 3.6, rust, { bevel: .2 })); });
    });
    // The locker on the stern deck still has something in it.
    f.box(.4, 4.7, -14.4, 8.6, 1, 8.6, works, { bevel: .15 });
    for (const s of [-1, 1]) { f.box(.4 + s * 3.9, 6.4, -14.4, .7, 2.8, 8, steel, { bevel: .15 }); f.box(.4, 6.4, -14.4 + s * 3.7, 7.6, 2.8, .7, steel, { bevel: .15 }); }
    f.box(.4, 5.3, -14.4, 7.2, .3, 6.8, pit, { bevel: 0 });
    for (let i = 0; i < 5; i++) f.lens(-2.6 + i * 1.5, 6.5, -10.3, .9, .7, .2, light(METER, i / 5, 2.6));
    f.glow(.4, 6.6, -10, 2.4, light(METER, .1, 1));
    f.lens(4.75, 6.6, -14.4, .2, .8, 2.4, light(STATUS, .1, 2.4), 1.8);
};
const wreckLid = f => { f.box(3.9, 0, 0, 8.2, .7, 8.4, livery, { bevel: .2 }); f.box(3.9, .4, 0, 4.4, .4, 4.6, hazard, { bevel: .1 }); f.tube([0, 0, -3.4], [0, 0, 3.4], .5, .5, 6, dark); };
// Still cooling until somebody picks the wreck clean.
const wreckCoals = f => {
    const hot = (order, gain = 1.8) => light(EMBER, order, gain, HOT);
    for (const s of [-1, 1]) { f.lens(-7.3, .3 + s * 2.95, -14.6, .7, .22, 7.8, hot(.2)); f.lens(-7.3, .3, -14.6 + s * 3.85, .7, 6, .22, hot(.6)); }
    f.glow(-7.8, 3.2, -17.6, 2.2, hot(.2)); f.glow(-7.8, -2.4, -11, 1.8, hot(.6));
    f.lens(1.3, .4, 5.1, 1.6, 1.4, .3, hot(.9)); f.glow(1.3, .4, 4.6, 2.4, hot(.9));
};
const wreckProng = f => {
    // The lost starboard claw, turning slowly beside its stump.
    f.box(0, 0, 0, 1.8, 2.1, 4.4, amber, { bevel: .3 }); f.at([0, 0, 2], [0, -.5, 0], g => { g.box(0, 0, 2, 1.5, 1.8, 4.4, slate, { bevel: .3 }); g.box(-.4, 0, 4.4, 1.7, 3.8, 1.2, hazard, { bevel: .25 }); });
    f.at([.1, 0, -2.6], [.3, .3, .5], g => g.box(0, 0, 0, 1.3, 1.4, 1.2, char, { bevel: .1 })); f.beam([.3, .3, -2], [1.4, 1.2, -4], .22, char);
};
const wreckPlate = f => { f.slab([[-2.6, -1.8], [2.1, -2.2], [2.8, .9], [.6, 2.4], [-2.2, 1.5]], -.2, .2, faded, char); f.box(0, 0, .3, 3, .4, .3, works, { bevel: 0 }); };
const wreckPose = (v, put) => {
    put('hull');
    const t = v.time * .16 + v.seed;
    put('lid', -3.8, 8.1, -14.4, 0, 0, v.open * 2.05);
    if (v.open < .99) put('coals', 0, 0, 0, 0, 0, 0, 1, 1 - v.open);
    put('prong', 12 + Math.sin(t) * .4, 2 + Math.cos(t * .7) * .4, 17.4, .5 + t * .3, .7, t * .2);
    put('plate', -11.5, 7 + Math.sin(t * .8) * .5, 2, t * .4, .4 + t * .25, 0);
    put('plate', 12.6, -7.4, -3.4 + Math.sin(t) * .5, 1 - t * .22, t * .3, .6, .72);
};

// Hidden bay --------------------------------------------------------------------
const armour = paint(0x69757f, PLATE, { scale: .5 }), lining = paint(0x4a5663, MACHINE, { metal: .6, scale: .5 }), rib = paint(0x7c8893, PLATE, { scale: .6 });
const stripe = paint(0xf0a52c, HAZARD, { metal: .2, scale: .5 }), scorched = paint(0x6e6763, BURNT, { metal: .5, scale: .5 });
const span = (f, x0, x1, y0, y1, z0, z1, coat, bevel = 0) => f.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, coat, { bevel });
const bayShell = f => {
    const lamp = order => light(POWER, order, 2.4, WARM);
    // Lining first, then frames flush with the clear room.
    f.mirror(g => {
        span(g, 62.5, 70, -44, 44, -90, 0, armour, .8);
        for (const z of [-85, -58, -31, -4]) span(g, 68, 71, -45, 45, z - 4, z + 4, slate, .6);
        for (const [y, z, h, w] of [[-20, -44, 26, 16], [12, -71, 34, 15], [22, -17, 20, 14]]) span(g, 69, 70.8, y - h / 2, y + h / 2, z - w / 2, z + w / 2, y > 0 ? fins : works, .3);
    });
    f.mirrorY(g => {
        span(g, -70, 70, 38.5, 44, -90, 0, armour, .8);
        for (const z of [-85, -58, -31, -4]) span(g, -68, 68, 42, 45, z - 4, z + 4, slate, .6);
        for (const [x, z, w, d] of [[-34, -44, 40, 15], [26, -71, 52, 14], [30, -17, 30, 14]]) span(g, x - w / 2, x + w / 2, 43, 44.8, z - d / 2, z + d / 2, works, .3);
    });
    span(f, -62.5, 62.5, -38.5, 38.5, -90, -84, lining);
    for (let i = 0; i < 5; i++) {
        const z = -78 + i * 18;
        span(f, -63, -60, -38.5, 38.5, z - 2, z + 2, rib, .6);
        f.mirrorY(g => span(g, -60, 12, 36, 39, z - 2, z + 2, rib, .6));
    }
    // Longitudinal rails and conduits sunk between the frames.
    for (const y of [-24, 0, 24]) span(f, -62.6, -61, y - 1.6, y + 1.6, -82, -6, y ? works : amber, .3);
    f.mirrorY(g => { for (const x of [-46, -14]) span(g, x - 2, x + 2, 37, 38.6, -82, -6, works, .3); });
    for (const y of [-12, 12]) f.tube([-61.6, y, -82], [-61.6, y, -6], 1, 1, 6, dark);
    // Rear bulkhead: shelving bones around a welded service door.
    for (const x of [-60, -36, -12, 10]) span(f, x - 1.4, x + 1.4, -36, 36, -85, -80, rib, .5);
    for (const y of [-13, 13]) span(f, -60, 12, y - 1.2, y + 1.2, -85, -80.4, rib, .4);
    span(f, -33, -15, -11, 11, -85, -81.6, slate, .8); span(f, -31, -17, 7, 10, -82, -81, stripe); span(f, -26.6, -21.4, -4, 2, -82, -80.8, dark, .4);
    for (const [x, y, w, coat] of [[-48, -29, 17, 0x7c4a38], [-49, 20, 14, 0x4f6f78], [-3, -28, 13, 0x8c7b4a], [-2, 21, 15, 0x5c6772]]) f.box(x, y, -83, w, 11, 4.4, paint(coat, RIB, { metal: .25 }), { bevel: .4 });
    // Work lights sit in the frames.
    for (const y of [-1, 1]) for (let i = 0; i < 4; i++) f.lens(-61, y * 33.4, -69 + i * 18, 1.4, 2.2, 11, lamp((i * .29 + (y > 0 ? .4 : 0)) % 1), 0);
    for (const x of [-48, -24, 0]) { f.lens(x, 33.6, -80.7, 13, 1.7, .9, lamp((x + 60) / 90)); f.glow(x, 33, -79.6, 7, lamp((x + 60) / 90)); }
    for (let i = 0; i < 4; i++) f.glow(-59.4, 33, -69 + i * 18, 5, lamp((i * .29 + .4) % 1));
    // Mouth: a chipped hazard sill all the way round.
    f.mirrorY(g => { for (let i = 0; i < 6; i++) span(g, -60 + i * 12.1, -48.4 + i * 12.1, 36, 39, -5.4, -.2, stripe, .5); });
    span(f, -63, -60, -36, 36, -5.4, -.2, stripe, .5);
    // Guide rails. A rack and a drive chain run in the channel.
    f.mirrorY((g, s) => {
        span(g, -71, 92, 41, 45, 0, 9.7, slate, .8); span(g, -70, 91, 38.6, 41, .4, 3, dark); span(g, -70, 91, 38.2, 41, 8, 9.8, steel, .4);
        for (let i = 0; i < 20; i++) span(g, -68 + i * 8, -65 + i * 8, 38.8, 41, 3, 7.6, works);
        for (const x of [-70.8, 88]) span(g, x, x + 3.8, 38, 44.8, .2, 10, stripe, .5);
        for (let i = 0; i < 12; i++) g.lens(-60 + i * 12.6, 43, 9.85, 4.2, 1.1, .3, light(CHASE, i / 4, 2.4));
        // Bracket holding the rail past the corner.
        span(g, 71, 91, 39.4, 44, -4, 0, works, .5);
        g.beam([72, 41.6, -14], [88, 41.6, -2.4], 2.2, steel); span(g, 71, 75, 38.4, 44.6, -16, 0, slate, .6);
    });
};
const bayJam = f => {
    // Buckled shutter slats in front, a crushed freight stack behind.
    span(f, 15, 62, -36, 36, -80, -6, pit);
    for (let i = 0; i < 9; i++) f.at([36.5, -32 + i * 8, -3.4], [0, 0, 0], g => {
        const lean = [0, .1, -.12, .16, .05, -.18, .12, -.06, 0][i];
        g.at([], [lean, 0, 0], h => h.box(0, 0, 0, 48.4, 7.3, 3.6, i % 4 === 3 ? scorched : paint(0x59646f, RIB, { metal: .5, scale: .6, turn: true }), { bevel: .5 }));
    });
    span(f, 12, 16, -36, 36, -5.6, -.3, stripe, .5);
    const tones = [0x8c4a35, 0x4d6d76, 0x9a7f45, 0x5f6d58, 0x6f767c];
    for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) {
        const k = row * 3 + i * 2, inset = [0, 1.2, .5, 1.8, .3][k % 5];
        f.at([18.4 + inset, -27 + row * 18, -15.6 + i * -18.2], [0, 0, 0], g => {
            g.box(0, 0, 0, 12, 17, 17.2, k % 5 === 1 ? scorched : paint(tones[k % 5], RIB, { metal: .3, scale: .7 }), { bevel: .5 });
            for (const s of [-1, 1]) g.box(-.15, 0, s * 8, 12.4, 17.4, 1.1, slate, { bevel: .2 });
        });
    }
    // Fallen frame pinning the stack.
    f.at([13.4, 0, -42], [.86, 0, 0], g => g.box(0, 0, 0, 2.2, 94, 3.4, scorched, { bevel: .5 }));
    f.beam([13.2, -34, -74], [13.2, 6, -60], 1.6, char); f.beam([13.2, 34, -12], [13.2, 12, -24], 1.4, rust);
};
// Hull armour cut loose along its seams and hung on the rails.
const bayPlate = f => {
    span(f, -62, 12, -38, 38, .4, 4.6, armour, .6);
    const outer = paint(0x7d8993, PLATE, { scale: .5 }), old = paint(0x8a3f33, PLATE, { metal: .3, scale: .5 });
    // Applique plates with torn edges.
    f.slab([[-59, -35], [-37, -35], [-36, -9], [-39, 4], [-59, 1]], 4.6, 7.4, outer, steel);
    f.slab([[-59, 4], [-40, 7], [-36, 20], [-37, 35], [-59, 35]], 4.6, 7.7, outer, steel);
    f.slab([[-33, -35], [-11, -35], [-10, -20], [-15, -8], [-32, -12]], 4.6, 7.2, old, steel);
    f.slab([[-34, 10], [-18, 13], [-12, 24], [-12, 35], [-33, 35]], 4.6, 7.6, old, steel);
    f.slab([[-8, -35], [4, -35], [4, 6], [-2, 3], [-7, -14]], 4.6, 7.5, outer, steel);
    f.slab([[-1, 10], [4, 12], [4, 35], [-8, 35], [-8, 24]], 4.6, 7.2, outer, steel);
    // The wound: scorched inner skin crossed by bent stringers.
    f.slab([[-34, -10], [-15, -6], [-6, -11], [-3, 6], [-9, 20], [-19, 11], [-35, 8]], 4.6, 5.1, scorched, char);
    for (const [x, y, r] of [[-28, 0, .2], [-18, 2, -.3], [-9, 3, .35]]) f.at([x, y, 5.8], [0, 0, r], g => g.box(0, 0, 0, 1.6, 17, 1.6, char, { bevel: .2 }));
    f.at([-19, 1, 5.7], [0, 0, 1.4], g => g.box(0, 0, 0, 1.2, 25, 1, rust, { bevel: .1 }));
    // Seam doublers, tow lugs and the lamps that give it away.
    for (const x of [-62, 6]) for (let i = 0; i < 6; i++) if (x > 0 ? i !== 3 : i !== 2) span(f, x + .2, x + [5.6, 4.2, 5.2][i % 3], -37.4 + i * 12.5, -25.2 + i * 12.5, 4, 6.4, i % 4 === 1 ? scorched : steel, .4);
    for (const y of [-26, 26]) f.at([-24, y, 6.4], [], g => { g.arc(1.6, 3, .8, 0, TAU, 10, amber, { bevel: .2 }); });
    for (const [x, y] of [[-55, -31], [-55, 31], [0, -31], [0, 31]]) { f.lens(x, y, 7.75, 3.4, 1.7, .4, light(STATUS, (x + y) * .013 + 1, 2.8)); f.glow(x, y, 8.4, 4.4, light(STATUS, (x + y) * .013 + 1, 1)); }
    for (let i = 0; i < 8; i++) f.lens(-55 + i * 3.4, -23, 7.5, 2, 3.4, .4, light(METER, i / 8, 2.6));
    f.at([-58, 0, 0], [], g => { for (const y of [-34, 34]) g.tube([0, y, .3], [0, y, 5], 2.4, 2.4, 8, dark); });
};
const bayPose = (v, put) => {
    put('shell');
    put('jam');
    // Never eased. The pilot can touch this plate.
    put('plate', v.progress * BAY_TRAVEL);
};

const CHARGE = 0xffae38;
// powers and levels replace the shared supply and lamp level per state.
export const ENCOUNTERS = {
    pod: { ink: { idle: GREEN, working: CHARGE, open: GREEN, closed: RED }, power: 1, powers: { working: 1, open: 0 }, levels: { idle: 1, open: 0 }, wander: .1, list: .3, pose: podPose,
        parts: { hull: [podHull, 2.4], hatch: [podHatch, 2.4] } },
    sentry: { scale: .93, ink: { idle: 0xff7a32, working: 0xff6a22, open: RED, closed: RED }, power: 0, powers: { working: 1, open: 0 }, levels: { idle: .1, open: 0 }, track: 10, turn: [0, 2.6, 0], pose: sentryPose,
        parts: { body: [sentryBody(false), 2.6], husk: [sentryBody(true), 2.6], gun: [sentryGun(false), 2.6], barrel: [sentryGun(true), 2.6], ring: [sentryRing, 2.6], hoop: [sentryHoop, 2.6] } },
    wreckage: { scale: .96, ink: { idle: 0xffa03a, working: CHARGE, open: CHARGE, closed: RED }, power: 0, powers: { working: .4, open: 0 }, levels: { open: 0 }, wander: .06, list: .3, pose: wreckPose,
        parts: { hull: [wreckHull, 3.4], lid: [wreckLid, 3], coals: [wreckCoals, 4], prong: [wreckProng, 2.4], plate: [wreckPlate, 2.4] } },
    bay: { ink: { idle: 0xffa03a, working: CHARGE, open: 0xffe2b0, closed: RED }, power: .3, powers: { working: .8 }, exact: true, pose: bayPose,
        parts: { shell: [bayShell, 17], jam: [bayJam, 17], plate: [bayPlate, 11] } },
};
