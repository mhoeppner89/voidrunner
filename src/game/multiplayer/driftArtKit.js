// Procedural flight hardware for The Drift: a small solid builder, one packed
// set of pixel skins and the three shader programs every prop shares.
import * as THREE from 'three';
import { createFlightEffectMaterial } from '../flightDepth.js';
import { seededRandom } from '../random.js';

// Skin layers.
export const PLATE = 0, MACHINE = 1, RIB = 2, HAZARD = 3, FIN = 4, BURNT = 5;
const LAYERS = 6, SKIN = 128, UNITS = 16; // Eight texels per flight unit.

// Lamp channels. STATUS, METER and CHASE take the object's signal colour, the
// others keep their own paint.
export const STATUS = 1, METER = 2, STROBE = 3, POWER = 4, CHASE = 5, EMBER = 6, DRIVE = 7;

// The flares repeat the lamp timing on the CPU. Keep both versions identical.
// status = progress, live, phase, power.
export function lampLevel(kind, order, progress, live, phase, power) {
    const fract = v => v - Math.floor(v);
    switch (kind) {
        case STATUS: return live * (.74 + .26 * Math.sin(phase * 2.2 + order * 6.283));
        case METER: return live * (order < progress ? 1 : .09 + (order < progress + .13 ? .4 * power * (.5 + .5 * Math.sin(phase * 7)) : 0));
        case STROBE: {
            const t = fract(phase * .55 + order);
            return Math.min(1, live * 2) * ((t < .06 ? 1 : 0) + (t > .15 && t < .21 ? .8 : 0));
        }
        case POWER: return power * (power < .97 && fract(phase * 1.7 + order * 3.1) < .22 ? .25 : 1);
        case CHASE: { const f = fract(order - phase * .5); return live * (.2 + 1.3 * f * f * f * f); }
        case EMBER: return .45 + .3 * Math.sin(phase * 1.3 + order * 9) * Math.sin(phase * 2.9 + order * 5);
        case DRIVE: return Math.max(0, power - .8) * 5; // Only under full power.
        default: return 0;
    }
}
const lampCode = /* glsl */`
    float lampLevel(float kind, float order, vec4 s){
        if(kind<.5) return 0.;
        if(kind<1.5) return s.y*(.74+.26*sin(s.z*2.2+order*6.283));
        if(kind<2.5) return s.y*(order<s.x ? 1. : .09+(order<s.x+.13 ? .4*s.w*(.5+.5*sin(s.z*7.)) : 0.));
        if(kind<3.5){
            float t=fract(s.z*.55+order);
            return min(1.,s.y*2.)*((t<.06?1.:0.)+(t>.15&&t<.21?.8:0.));
        }
        if(kind<4.5) return s.w*(s.w<.97&&fract(s.z*1.7+order*3.1)<.22 ? .25 : 1.);
        if(kind<5.5){ float f=fract(order-s.z*.5); return s.y*(.2+1.3*f*f*f*f); }
        if(kind>6.5) return max(0.,s.w-.8)*5.;
        return .45+.3*sin(s.z*1.3+order*9.)*sin(s.z*2.9+order*5.);
    }`;

// Paint ------------------------------------------------------------------

const ink = new THREE.Color();
export function paint(hex, skin = PLATE, { metal = .45, scale = 1, turn = false } = {}) {
    ink.setHex(hex);
    return { color: [ink.r, ink.g, ink.b], skin, metal, scale, turn, lamp: 0, order: 0, gain: 0 };
}
// A lamp is a dark lens with its own light. `hex` is ignored by the channels
// that carry the object's signal colour.
export function light(kind, order = 0, gain = 2.2, hex = 0xffffff) {
    return { ...paint(hex, PLATE, { metal: 0 }), lamp: kind, order, gain };
}

let skinPixels;
// Red is tone (one half is neutral), green is exposed metal, blue is
// roughness. Everything is drawn on the pixel grid with hard steps.
export function driftSkins() {
    if (skinPixels) return skinPixels;
    const data = new Uint8Array(SKIN * SKIN * 4 * LAYERS);
    const S = SKIN - 1;
    const put = (layer, x, y, tone, wear = 0, rough = .62) => {
        const i = (layer * SKIN * SKIN + (y & S) * SKIN + (x & S)) * 4;
        data[i] = tone * 255; data[i + 1] = wear * 255; data[i + 2] = rough * 255; data[i + 3] = 255;
    };
    const shade = (layer, x, y, by) => {
        const i = (layer * SKIN * SKIN + (y & S) * SKIN + (x & S)) * 4;
        data[i] = Math.max(0, Math.min(255, data[i] * by));
    };
    const chip = (layer, x, y, wear, tone = .56) => put(layer, x, y, tone, wear, .38);
    // Panels: a seam, a lit upper edge, a shaded foot and rivets.
    function panel(layer, rng, x0, y0, w, h, base, spread) {
        const tone = base + (Math.floor(rng() * 5) / 4 - .5) * spread, rough = .55 + rng() * .2;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const seam = x === 0 || y === 0;
            const lit = y === h - 1 || x === 1, foot = y === 1 || x === w - 1;
            put(layer, x0 + x, y0 + y, seam ? .2 : tone * (lit ? 1.24 : foot ? .8 : 1), 0, rough);
        }
        if (w > 11 && h > 9) for (const [x, y] of [[3, 3], [w - 3, 3], [3, h - 3], [w - 3, h - 3]]) {
            put(layer, x0 + x, y0 + y, tone * .55, 0, rough);
            put(layer, x0 + x, y0 + y + 1, tone * 1.35, .3, rough);
        }
        const chips = Math.floor(rng() * 5);
        for (let i = 0; i < chips; i++) {
            const along = 1 + Math.floor(rng() * (w - 2)), run = 1 + Math.floor(rng() * 4);
            for (let j = 0; j < run; j++) chip(layer, x0 + Math.min(w - 1, along + j), y0 + h - 1 - (j & 1), .9);
        }
    }
    function split(layer, rng, x, y, w, h, base, spread, least) {
        const wide = w > h ? w > least * 2 : false, tall = h >= w ? h > least * 2 : false;
        if (!wide && !tall || w * h < 900 && rng() < .3) { panel(layer, rng, x, y, w, h, base, spread); return; }
        const size = wide ? w : h, cut = Math.round((size * (.32 + rng() * .36)) / 4) * 4;
        if (wide) { split(layer, rng, x, y, cut, h, base, spread, least); split(layer, rng, x + cut, y, w - cut, h, base, spread, least); }
        else { split(layer, rng, x, y, w, cut, base, spread, least); split(layer, rng, x, y + cut, w, h - cut, base, spread, least); }
    }
    let rng = seededRandom('drift-plate');
    split(PLATE, rng, 0, 0, SKIN, SKIN, .5, .13, 16);
    // Grime runs down from the seams.
    for (let i = 0; i < 46; i++) {
        const x = Math.floor(rng() * SKIN), y = Math.floor(rng() * SKIN), run = 5 + Math.floor(rng() * 17);
        for (let j = 0; j < run; j++) shade(PLATE, x, y - j, .8 + .17 * j / run);
    }
    rng = seededRandom('drift-machine');
    split(MACHINE, rng, 0, 0, SKIN, SKIN, .38, .24, 8);
    for (let i = 0; i < 26; i++) {
        const x = Math.floor(rng() * 32) * 4, y = Math.floor(rng() * 32) * 4, w = 8 + Math.floor(rng() * 5) * 4;
        // Louvres and conduits over the panels.
        if (rng() < .55) for (let r = 0; r < 4; r++) for (let j = 0; j < w; j++) {
            put(MACHINE, x + j, y + r * 3, .13); put(MACHINE, x + j, y + r * 3 + 1, .68, .35, .4);
        } else for (let j = 0; j < w * 2; j++) for (let r = 0; r < 4; r++)
            put(MACHINE, x + j, y + r, [.2, .45, .74, .34][r] * (j % 12 === 0 ? .6 : 1), .5, .35);
    }
    rng = seededRandom('drift-rib');
    for (let y = 0; y < SKIN; y++) for (let x = 0; x < SKIN; x++) {
        const rail = y % 64 < 4, r = x % 8;
        put(RIB, x, y, rail ? [.22, .6, .55, .38][y % 64] : [.3, .42, .55, .64, .6, .52, .46, .34][r], 0, .7);
    }
    for (let i = 0; i < 150; i++) {
        const x = Math.floor(rng() * 16) * 8 + 3, y = Math.floor(rng() * SKIN), run = 1 + Math.floor(rng() * 5);
        for (let j = 0; j < run; j++) chip(RIB, x + (rng() < .3 ? 1 : 0), y + j, .75, .5);
    }
    // Stencilled freight blocks, as short bars.
    for (let i = 0; i < 5; i++) {
        const x = 8 + Math.floor(rng() * 12) * 8, y = 12 + Math.floor(rng() * 5) * 20;
        for (let row = 0; row < 3; row++) for (let j = 0; j < 14; j++)
            if (rng() < .72) for (let k = 0; k < 2; k++) put(RIB, x + j, y + row * 4 + k, .86);
    }
    rng = seededRandom('drift-hazard');
    for (let y = 0; y < SKIN; y++) for (let x = 0; x < SKIN; x++)
        put(HAZARD, x, y, ((x + y) & 31) < 16 ? .56 : .075, 0, .66);
    for (let i = 0; i < 260; i++) chip(HAZARD, Math.floor(rng() * SKIN), Math.floor(rng() * SKIN), .8, .42);
    for (let y = 0; y < SKIN; y++) for (let x = 0; x < SKIN; x++) {
        const fx = x % 16, fy = y % 32;
        const frame = fx === 0 || fy < 2;
        put(FIN, x, y, frame ? .82 : fx % 3 === 1 ? .3 : fy > 28 ? .62 : .46, frame ? .5 : 0, frame ? .4 : .3);
    }
    rng = seededRandom('drift-burnt');
    split(BURNT, rng, 0, 0, SKIN, SKIN, .3, .2, 12);
    for (let i = 0; i < 60; i++) {
        const cx = rng() * SKIN, cy = rng() * SKIN, r = 3 + rng() * 11, dark = .35 + rng() * .45;
        for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++)
            if (x * x + y * y < r * r * (.6 + .4 * rng())) shade(BURNT, Math.floor(cx + x), Math.floor(cy + y), dark);
    }
    for (let i = 0; i < 240; i++) chip(BURNT, Math.floor(rng() * SKIN), Math.floor(rng() * SKIN), .9, .5);
    return skinPixels = data;
}

// Solids -----------------------------------------------------------------

const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

// Collects flat-shaded solids into one buffer. Pieces are written in local
// coordinates and placed by nested `at` frames.
export class Forge {
    constructor(seed, cell) {
        this.rng = seededRandom('drift-' + seed);
        this.cell = cell; // Largest facet, so the baked occlusion has corners to sit on.
        this.position = []; this.normal = []; this.color = []; this.skin = []; this.lamp = [];
        this.flares = [];
        this.frame = new THREE.Matrix4();
        this.offset = [0, 0];
    }
    at([x = 0, y = 0, z = 0], [rx = 0, ry = 0, rz = 0], draw, scale = [1, 1, 1]) {
        const before = this.frame;
        this.frame = before.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...scale)));
        draw(this);
        this.frame = before;
        return this;
    }
    mirror(draw) {
        draw(this, 1);
        return this.at([], [], f => draw(f, -1), [-1, 1, 1]);
    }
    mirrorY(draw) {
        draw(this, 1);
        return this.at([], [], f => draw(f, -1), [1, -1, 1]);
    }
    piece() { this.offset = [Math.floor(this.rng() * 16) / 16, Math.floor(this.rng() * 16) / 16]; return this; }

    // One triangle, with its normals and skin coordinates in local space.
    tri(points, normals, uv, coat) {
        const flip = this.frame.determinant() < 0;
        for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
            a.copy(points[k]).applyMatrix4(this.frame);
            n.copy(normals[k]).transformDirection(this.frame);
            this.position.push(a.x, a.y, a.z);
            this.normal.push(n.x, n.y, n.z);
            this.color.push(coat.color[0], coat.color[1], coat.color[2]);
            this.skin.push(uv[k][0], uv[k][1], coat.skin);
            this.lamp.push(coat.lamp, coat.order, coat.gain, coat.metal);
        }
    }
    // A quad facing `out`, split to the facet size.
    quad(p, coat, out, normals, uvs) {
        n.copy(p[1]).sub(p[0]).cross(c.copy(p[3]).sub(p[0]));
        if (n.lengthSq() < 1e-9) n.copy(p[2]).sub(p[1]).cross(c.copy(p[3]).sub(p[1]));
        if (n.lengthSq() < 1e-9) return;
        n.normalize();
        if (out && n.dot(out) < 0) {
            n.negate();
            p = [p[1], p[0], p[3], p[2]];
            if (normals) normals = [normals[1], normals[0], normals[3], normals[2]];
            if (uvs) uvs = [uvs[1], uvs[0], uvs[3], uvs[2]];
        }
        const flat = n.clone(), scale = coat.scale / UNITS;
        const ax = Math.abs(flat.x), ay = Math.abs(flat.y), az = Math.abs(flat.z);
        const project = q => {
            let [u, v] = ax > ay && ax > az ? [q.z, q.y] : ay > az ? [q.x, q.z] : [q.x, q.y];
            if (coat.turn) [u, v] = [v, u];
            return [u * scale + this.offset[0], v * scale + this.offset[1]];
        };
        const limit = coat.lamp ? Infinity : this.cell;
        const cols = Math.min(8, Math.ceil(Math.max(p[0].distanceTo(p[1]), p[3].distanceTo(p[2])) / limit - .01) || 1);
        const rows = Math.min(8, Math.ceil(Math.max(p[0].distanceTo(p[3]), p[1].distanceTo(p[2])) / limit - .01) || 1);
        const spot = (u, v) => p[0].clone().lerp(p[1], u).lerp(b.copy(p[3]).lerp(p[2], u), v);
        const turnAt = (u, v) => !normals ? flat : normals[0].clone().lerp(normals[1], u)
            .lerp(b.copy(normals[3]).lerp(normals[2], u), v).normalize();
        const mix = (u, v, k) => (uvs[0][k] * (1 - u) + uvs[1][k] * u) * (1 - v) + (uvs[3][k] * (1 - u) + uvs[2][k] * u) * v;
        const skinAt = (u, v, q) => uvs ? [mix(u, v, 0) * scale + this.offset[0], mix(u, v, 1) * scale + this.offset[1]] : project(q);
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
            const at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => [u / cols, v / rows]);
            const q = at.map(([u, v]) => spot(u, v)), m = at.map(([u, v]) => turnAt(u, v));
            const w = at.map(([u, v], k) => skinAt(u, v, q[k]));
            if (q[0].distanceToSquared(q[1]) > 1e-9) this.tri([q[0], q[1], q[2]], [m[0], m[1], m[2]], [w[0], w[1], w[2]], coat);
            if (q[2].distanceToSquared(q[3]) > 1e-9) this.tri([q[0], q[2], q[3]], [m[0], m[2], m[3]], [w[0], w[2], w[3]], coat);
        }
    }
    // Bevelled block. The bevels carry a brighter worn edge. `nose` scales the
    // +Z end, `lift` slides it along Y.
    box(x, y, z, w, h, d, coat, { bevel = Math.min(w, h, d) * .12, nose = [1, 1], lift = 0, faces } = {}) {
        this.piece();
        const hw = w / 2, hh = h / 2, hd = d / 2, B = Math.min(bevel, hw * .9, hh * .9, hd * .9);
        const point = (sx, sy, sz, face) => {
            const px = sx * (hw - (face === 0 ? 0 : B)), py = sy * (hh - (face === 1 ? 0 : B)), pz = sz * (hd - (face === 2 ? 0 : B));
            const t = (pz + hd) / d;
            return new THREE.Vector3(x + px * (1 + (nose[0] - 1) * t), y + py * (1 + (nose[1] - 1) * t) + lift * t, z + pz);
        };
        const S = [-1, 1], edge = B > 0 && !coat.lamp ? { ...coat, color: coat.color.map(v => Math.min(1, v * 1.35 + .015)), skin: PLATE } : coat;
        const signs = [];
        for (const s of S) {
            signs.push([0, s, [[s, -1, -1], [s, 1, -1], [s, 1, 1], [s, -1, 1]]]);
            signs.push([1, s, [[-1, s, -1], [1, s, -1], [1, s, 1], [-1, s, 1]]]);
            signs.push([2, s, [[-1, -1, s], [1, -1, s], [1, 1, s], [-1, 1, s]]]);
        }
        for (const [face, s, corners] of signs) {
            const out = new THREE.Vector3().setComponent(face, s);
            this.quad(corners.map(q => point(...q, face)), faces?.[face * 2 + (s > 0 ? 1 : 0)] ?? coat, out);
        }
        if (B <= 0) return this;
        for (const s of S) for (const t of S) {
            for (const [f, g, k] of [[0, 1, 2], [0, 2, 1], [1, 2, 0]]) {
                const sign = v => { const q = []; q[f] = s; q[g] = t; q[k] = v; return q; };
                const out = new THREE.Vector3().setComponent(f, s).setComponent(g, t);
                this.quad([point(...sign(-1), f), point(...sign(1), f), point(...sign(1), g), point(...sign(-1), g)], edge, out);
            }
            for (const v of S) {
                const p = [0, 1, 2].map(f => point(s, t, v, f));
                this.quad([p[0], p[1], p[2], p[2]], edge, new THREE.Vector3(s, t, v));
            }
        }
        return this;
    }
    // Round or prismatic barrel between two points.
    tube(from, to, r0, r1, sides, coat, { caps = true, capCoat = coat, spin = 0, inner = 0 } = {}) {
        this.piece();
        const p = new THREE.Vector3(...from), q = new THREE.Vector3(...to), axis = q.clone().sub(p), length = axis.length();
        axis.normalize();
        const u = (Math.abs(axis.y) > .9 ? X : Y).clone().cross(axis).normalize(), v = axis.clone().cross(u);
        const dir = k => { const t = k / sides * Math.PI * 2 + spin; return u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); };
        const girth = Math.PI * 2 * Math.max(r0, r1) / sides;
        for (let k = 0; k < sides; k++) {
            const d0 = dir(k), d1 = dir(k + 1), mid = d0.clone().add(d1);
            const ring = (base, d, r) => base.clone().addScaledVector(d, r);
            this.quad([ring(p, d0, r0), ring(p, d1, r0), ring(q, d1, r1), ring(q, d0, r1)], coat, mid,
                sides >= 8 ? [d0, d1, d1, d0] : undefined, [[k * girth, 0], [(k + 1) * girth, 0], [(k + 1) * girth, length], [k * girth, length]]);
            if (!caps) continue;
            this.quad([p, ring(p, d0, r0), ring(p, d1, r0), ring(p, d1, r0)], capCoat, axis.clone().negate());
            this.quad([q, ring(q, d0, r1), ring(q, d1, r1), ring(q, d1, r1)], capCoat, axis);
            if (inner) { // A dark throat behind a nozzle or a lens.
                const back = q.clone().addScaledVector(axis, .02);
                this.quad([back, ring(back, d0, r1 * inner), ring(back, d1, r1 * inner), ring(back, d1, r1 * inner)], capCoat.throat ?? capCoat, axis);
            }
        }
        return this;
    }
    // Turned about Z from [radius, z] points. The outside follows +Z, so a
    // path that comes back down makes the bore.
    lathe(profile, sides, coats, { spin = Math.PI / sides, smooth = false } = {}) {
        this.piece();
        for (let i = 1; i < profile.length; i++) {
            const [r0, z0] = profile[i - 1], [r1, z1] = profile[i], coat = Array.isArray(coats) ? coats[i - 1] : coats;
            if (!coat) continue;
            const run = Math.hypot(r1 - r0, z1 - z0), girth = Math.PI * 2 * Math.max(r0, r1) / sides;
            for (let k = 0; k < sides; k++) {
                const t0 = k / sides * Math.PI * 2 + spin, t1 = (k + 1) / sides * Math.PI * 2 + spin, tm = (t0 + t1) / 2;
                const ring = (t, r, z) => new THREE.Vector3(Math.cos(t) * r, Math.sin(t) * r, z);
                const face = t => ring(t, z1 - z0, r0 - r1).normalize();
                this.quad([ring(t0, r0, z0), ring(t1, r0, z0), ring(t1, r1, z1), ring(t0, r1, z1)], coat, face(tm),
                    smooth ? [face(t0), face(t1), face(t1), face(t0)] : undefined,
                    [[k * girth, 0], [(k + 1) * girth, 0], [(k + 1) * girth, run], [k * girth, run]]);
            }
        }
        return this;
    }
    // Curved bar about Z.
    arc(r0, r1, half, from, to, steps, coat, { bevel = 0, inside = coat, face = coat } = {}) {
        this.piece();
        const B = bevel, section = [[r0, -half + B], [r0 + B, -half], [r1 - B, -half], [r1, -half + B], [r1, half - B], [r1 - B, half], [r0 + B, half], [r0, half - B]];
        const coats = [coat, face, coat, coat, coat, face, coat, inside];
        const at = (t, [r, z]) => new THREE.Vector3(Math.cos(t) * r, Math.sin(t) * r, z);
        const middle = [(r0 + r1) / 2, 0], mean = (r0 + r1) / 2;
        for (let k = 0; k < 8; k++) {
            const p = section[k], q = section[(k + 1) % 8], wide = Math.hypot(q[0] - p[0], q[1] - p[1]);
            if (wide < 1e-6) continue;
            for (let i = 0; i < steps; i++) {
                const t0 = from + (to - from) * i / steps, t1 = from + (to - from) * (i + 1) / steps, tm = (t0 + t1) / 2;
                const out = at(tm, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]).sub(at(tm, middle));
                this.quad([at(t0, p), at(t1, p), at(t1, q), at(t0, q)], coats[k], out, undefined,
                    [[t0 * mean, 0], [t1 * mean, 0], [t1 * mean, wide], [t0 * mean, wide]]);
            }
        }
        for (const [t, s] of [[from, -1], [to, 1]]) {
            const out = new THREE.Vector3(-Math.sin(t), Math.cos(t), 0).multiplyScalar(s), core = at(t, middle);
            for (let k = 0; k < 8; k++) this.quad([core, at(t, section[k]), at(t, section[(k + 1) % 8]), at(t, section[(k + 1) % 8])], coat, out);
        }
        return this;
    }
    // Extruded convex outline in XY.
    slab(outline, z0, z1, coat, rim = coat) {
        this.piece();
        const mid = outline.reduce((m, p) => [m[0] + p[0] / outline.length, m[1] + p[1] / outline.length], [0, 0]);
        const at = ([x, y], z) => new THREE.Vector3(x, y, z);
        outline.forEach((p, i) => {
            const q = outline[(i + 1) % outline.length];
            for (const [z, s] of [[z0, -1], [z1, 1]]) this.quad([at(mid, z), at(p, z), at(q, z), at(q, z)], coat, new THREE.Vector3(0, 0, s));
            const out = new THREE.Vector3((p[0] + q[0]) / 2 - mid[0], (p[1] + q[1]) / 2 - mid[1], 0);
            this.quad([at(p, z0), at(q, z0), at(q, z1), at(p, z1)], rim, out);
        });
        return this;
    }
    beam(from, to, width, coat) { return this.tube(from, to, width * .707, width * .707, 4, coat, { spin: Math.PI / 4 }); }
    // Square lattice girder along Z.
    truss(z0, z1, size, bays, coat, bar = size * .14, brace = coat) {
        const s = size / 2, corners = [[s, s], [-s, s], [-s, -s], [s, -s]], step = (z1 - z0) / bays;
        for (const [x, y] of corners) this.beam([x, y, z0], [x, y, z1], bar, coat);
        for (let i = 0; i <= bays; i++) {
            const z = z0 + i * step;
            corners.forEach(([x, y], k) => {
                const [u, v] = corners[(k + 1) % 4];
                this.beam([x, y, z], [u, v, z], bar * .75, brace);
                if (i < bays) this.beam((i + k) % 2 ? [x, y, z] : [u, v, z], (i + k) % 2 ? [u, v, z + step] : [x, y, z + step], bar * .6, brace);
            });
        }
        return this;
    }
    // A lens on the surface and, with `flare`, its glow against the sky.
    lens(x, y, z, w, h, d, coat, flare = 0) {
        this.box(x, y, z, w, h, d, coat, { bevel: 0 });
        return flare ? this.glow(x, y, z, flare, coat) : this;
    }
    glow(x, y, z, size, coat) {
        a.set(x, y, z).applyMatrix4(this.frame);
        this.flares.push({ x: a.x, y: a.y, z: a.z, size, kind: coat.lamp, order: coat.order, color: coat.color,
            own: coat.lamp !== STATUS && coat.lamp !== METER && coat.lamp !== CHASE });
        return this;
    }
    bake() {
        const steps = this.bakeSteps();
        for (;;) { const { done, value } = steps.next(); if (done) return value; }
    }
    // The same bake with frequent places to pause. The caller watches the clock.
    *bakeSteps() {
        const position = new Float32Array(this.position), normal = new Float32Array(this.normal);
        yield;
        const color = new Float32Array(this.color), count = position.length / 3;
        yield;
        yield* occlude(position, normal, color, this.lamp, count);
        let radius = 0;
        for (let i = 0; i < position.length; i += 3) radius = Math.max(radius, Math.hypot(position[i], position[i + 1], position[i + 2]));
        yield;
        const mesh = { position, normal, color, skin: new Float32Array(this.skin), lamp: new Float32Array(this.lamp), flares: this.flares, radius, count };
        this.position = this.normal = this.color = this.skin = this.lamp = null;
        return mesh;
    }
}

// Occlusion from a coarse occupancy grid. Cheap enough to run while the
// sector prepares, and it seats every bolted part on its hull.
const GRID = 36, REACH = [1.7, 3, 4.6], PAUSE = 768; // Vertices between two pauses.
const rays = new Float64Array(Array.from({ length: 18 }, (_, i) => {
    const y = 1 - (i + .5) / 9, r = Math.sqrt(1 - y * y), t = i * 2.399963;
    return [Math.cos(t) * r, y, Math.sin(t) * r];
}).flat());
function* occlude(position, normal, color, lamp, count) {
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < 3; k++) {
        let least = Infinity, most = -Infinity;
        for (let i = k; i < position.length; i += 3) { const v = position[i]; if (v < least) least = v; if (v > most) most = v; }
        low[k] = least; high[k] = most;
    }
    const cell = Math.max(high[0] - low[0], high[1] - low[1], high[2] - low[2]) / (GRID - 8) || 1;
    const solid = new Uint8Array(GRID ** 3);
    const index = (x, y, z) => {
        const i = Math.floor((x - low[0]) / cell) + 4, j = Math.floor((y - low[1]) / cell) + 4, k = Math.floor((z - low[2]) / cell) + 4;
        return i < 0 || j < 0 || k < 0 || i >= GRID || j >= GRID || k >= GRID ? -1 : (k * GRID + j) * GRID + i;
    };
    for (let t = 0; t < count; t += 3) {
        if (t % PAUSE === 0) yield;
        const o = t * 3;
        const x0 = position[o], y0 = position[o + 1], z0 = position[o + 2], x1 = position[o + 3], y1 = position[o + 4], z1 = position[o + 5];
        const x2 = position[o + 6], y2 = position[o + 7], z2 = position[o + 8];
        // Sit just inside the solid, so a face doesn't shade itself.
        const ix = normal[o] * cell * .3, iy = normal[o + 1] * cell * .3, iz = normal[o + 2] * cell * .3;
        const long = Math.max(Math.hypot(x1 - x0, y1 - y0, z1 - z0), Math.hypot(x2 - x0, y2 - y0, z2 - z0));
        const steps = Math.min(12, Math.ceil(long / cell * 1.5));
        for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) {
            const u = i / steps, v = j / steps, w = 1 - u - v;
            const g = index(x0 * w + x1 * u + x2 * v - ix, y0 * w + y1 * u + y2 * v - iy, z0 * w + z1 * u + z2 * v - iz);
            if (g >= 0) solid[g] = 1;
        }
    }
    // Plain indexed loops: WebKit runs destructuring here several times slower.
    const near = REACH[0] * cell, middle = REACH[1] * cell, far = REACH[2] * cell, shade = new Float64Array(count).fill(-1);
    for (let i = 0; i < count; i++) {
        if (i % PAUSE === 0) yield;
        if (lamp[i * 4] > 0) continue;
        const o = i * 3, nx = normal[o], ny = normal[o + 1], nz = normal[o + 2], px = position[o], py = position[o + 1], pz = position[o + 2];
        // Two of a quad's six corners repeat. They share their shade.
        let open = -1;
        for (let t = i - 1; t >= 0 && t >= i - 5; t--) {
            const q = t * 3;
            if (position[q] === px && position[q + 1] === py && position[q + 2] === pz && normal[q] === nx && normal[q + 1] === ny && normal[q + 2] === nz) { open = shade[t]; break; }
        }
        if (open < 0) {
            const bx = px + nx * cell * .5, by = py + ny * cell * .5, bz = pz + nz * cell * .5;
            let total = 0, blocked = 0;
            for (let k = 0; k < rays.length; k += 3) {
                const x = rays[k], y = rays[k + 1], z = rays[k + 2], facing = x * nx + y * ny + z * nz;
                if (facing < .2) continue;
                total += facing;
                for (let s = 0; s < 3; s++) {
                    const r = s === 0 ? near : s === 1 ? middle : far, g = index(bx + x * r, by + y * r, bz + z * r);
                    if (g >= 0 && solid[g]) { blocked += facing * (1 - s * .27); break; }
                }
            }
            open = 1 - .74 * blocked / (total || 1);
        }
        shade[i] = open;
        color[o] *= open; color[o + 1] *= open; color[o + 2] *= open;
    }
}

// Shared programs --------------------------------------------------------

export function createHardwareMaterial() {
    const skins = new THREE.DataArrayTexture(driftSkins(), SKIN, SKIN, LAYERS);
    skins.wrapS = skins.wrapT = THREE.RepeatWrapping;
    skins.magFilter = THREE.NearestFilter;
    skins.minFilter = THREE.LinearMipmapLinearFilter;
    skins.generateMipmaps = true;
    skins.anisotropy = 4;
    skins.needsUpdate = true;
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .5, roughness: .6 });
    material.name = 'Drift hardware';
    material.customProgramCacheKey = () => 'drift-hardware-v1';
    material.onBeforeCompile = shader => {
        shader.uniforms.skins = { value: skins };
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
                attribute vec3 skin; attribute vec4 lamp,signal,status;
                varying vec3 vSkin,vLamp; varying vec2 vCoat; varying float vLens;
                ${lampCode}`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                vSkin=skin; vCoat=vec2(lamp.w,signal.a); vLens=lamp.x;
                vec3 lampInk=lamp.x>.5&&lamp.x<2.5||lamp.x>4.5&&lamp.x<5.5 ? signal.rgb : color.rgb;
                vLamp=lampInk*(lampLevel(lamp.x,lamp.y,status)*lamp.z*.62);`);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform sampler2DArray skins;
                varying vec3 vSkin,vLamp; varying vec2 vCoat; varying float vLens;`)
            .replace('#include <color_fragment>', `
                if(vCoat.y<.999){
                    // A short ordered dissolve keeps discovery from popping.
                    ivec2 cell=ivec2(gl_FragCoord.xy)&3;
                    int order=cell.x^cell.y;
                    float mark=float(((order&1)<<3)|((cell.y&1)<<2)|(order&2)|((cell.y&2)>>1))/16.;
                    if(vCoat.y<=mark)discard;
                }
                vec4 coat=texture(skins,vec3(vSkin.xy,floor(vSkin.z+.5)));
                #include <color_fragment>
                diffuseColor.rgb=mix(diffuseColor.rgb*coat.r*2.,vec3(.36,.39,.43)*coat.r*1.7,coat.g*.8);
                // A lens is dark glass until it's lit.
                if(vLens>.5)diffuseColor.rgb*=.06;`)
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=coat.b;')
            .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vCoat.x,.85,coat.g);')
            .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vLamp;');
    };
    return { material, skins };
}

// Every glow in the sector, in one additive draw. Small lamps keep a minimum
// angular size, but stay behind cover.
export function createFlareMaterial() {
    return createFlightEffectMaterial({
        vertexShader: `
            attribute vec4 place,tint; varying vec2 coord; varying vec3 ink;
            void main(){
                vec4 eye=modelViewMatrix*vec4(place.xyz,1.);
                float depth=max(.01,-eye.z), size=max(place.w,depth*.0085*tint.a);
                // Nudge the sprite clear of the lens it sits on.
                eye.xyz*=max(.6,1.-min(place.w,depth*.02)/depth);
                eye.xy+=position.xy*size;
                coord=position.xy;
                ink=tint.rgb*(1.-smoothstep(1800.,3000.,depth));
                gl_Position=projectionMatrix*eye;
            }`,
        fragmentShader: `
            varying vec2 coord; varying vec3 ink;
            void main(){
                float r=length(coord); if(r>=1.)discard;
                float soft=1.-r, core=1.-smoothstep(.07,.2,r);
                float ray=max(0.,1.-abs(coord.x)*11.)+max(0.,1.-abs(coord.y)*11.);
                gl_FragColor=vec4(ink*(soft*soft*soft*1.05+ray*soft*soft*.4)+(ink*.6+vec3(.4)*max(ink.r,max(ink.g,ink.b)))*core,1.);
            }`,
        transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    });
}

// Energy fields: 0 transmission column, 1 slip rim, 2 lit bay, 3 drive plume.
export const COLUMN = 0, RIM = 1, BAY = 2, PLUME = 3;
export function createFieldMaterial() {
    return createFlightEffectMaterial({
        vertexShader: `
            attribute vec3 field; attribute vec4 signal,status;
            varying vec3 vField; varying vec4 vSignal,vStatus;
            void main(){
                vField=field; vSignal=signal; vStatus=status;
                gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
            }`,
        fragmentShader: `
            varying vec3 vField; varying vec4 vSignal,vStatus;
            void main(){
                float u=vField.x, v=vField.y, t=vStatus.z, glow=0., white=0.;
                if(vField.z<.5){
                    float side=max(0.,1.-abs(u*2.-1.)), pulse=fract(v*3.-t*.8);
                    glow=side*side*(1.-v)*(.35+1.5*step(.78,pulse)*side);
                    white=pow(side,10.)*(1.-v)*.6;
                }else if(vField.z<1.5){
                    // v is one at the metal and falls to zero inside the opening.
                    float cells=u*72., row=floor(cells), along=fract(cells);
                    float wave=fract(u*3.-t*.32), gate=step(.22,along)*step(mod(row,6.),4.5);
                    float edge=smoothstep(.93,.99,v);
                    glow=v*v*v*.3+edge*(.9+.8*wave*wave*wave)+gate*step(.6,v)*(1.-step(.82,v))*(.18+1.4*pow(wave,6.));
                    white=edge*wave*wave*.45;
                }else if(vField.z<2.5){
                    float r=length(vec2(u,v)*2.-1.);
                    glow=max(0.,1.-r); glow*=glow*(.8+.2*sin(t*3.)); white=glow*glow*.35;
                }else{
                    float side=max(0.,1.-abs(u*2.-1.));
                    glow=side*side*(1.-v)*(1.-v)*(1.05+.2*sin(t*23.)); white=pow(side,6.)*pow(1.-v,5.);
                }
                vec3 ink=vField.z>2.5 ? vec3(.16,.55,1.) : vSignal.rgb;
                gl_FragColor=vec4((ink*glow+vec3(.75,.92,1.)*white*max(ink.r,max(ink.g,ink.b)))*vSignal.a,1.);
            }`,
        transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending,
    });
}
// Crossed or annular light sheets for the field program.
export function fieldSheet(mode, quads) {
    const position = [], field = [];
    for (const quad of quads) for (const k of [0, 1, 2, 0, 2, 3]) {
        position.push(...quad[k].slice(0, 3));
        field.push(quad[k][3], quad[k][4], mode);
    }
    return { position: new Float32Array(position), field: new Float32Array(field), count: position.length / 3, flares: [], radius: 0 };
}
