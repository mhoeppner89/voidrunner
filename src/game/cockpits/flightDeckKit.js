// Flight deck fabrication, modelled in code. The camera sits at the origin looking
// down -Z. Parts are placed by their pixel in the 1851 x 850 cockpit layout and
// a depth, then built in the local coordinates of a real panel plane.
// Everything static is merged into six draws. The textures are generated from
// data (no canvas), so the module also builds headless.
import * as THREE from 'three';

const WIDTH = 1851, HEIGHT = 850, FOCAL = 900, CX = WIDTH / 2, CY = HEIGHT / 2;
const TEXEL = 1.35; // world units per texel, about one and a half layout pixels at the panel
const MIRROR = 1854; // the monitor bank is centred a little right of the layout

// ---------------------------------------------------------------- utilities
const rng = seed => () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const linear = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const hexCache = new Map();
const rgb = hex => {
    if (Array.isArray(hex)) return hex;
    let c = hexCache.get(hex);
    if (!c) hexCache.set(hex, c = [linear(hex >> 16 & 255), linear(hex >> 8 & 255), linear(hex & 255)]);
    return c;
};
// Carry a finish through the bevels and shadows of a painted metal fitting.
// Never annotate the shared colour cache (e.g. brass is also used for screws).
const enamel = (hex, finish) => Object.assign([...rgb(hex)], {finish});
const dim = (hex, k) => {
    const c = rgb(hex), shade = c.map(v => v * k);
    if (c.finish) shade.finish = c.finish;
    return shade;
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Layout pixel at a depth, in world coordinates. */
const at = (x, y, d) => V((x - CX) * d / FOCAL, (CY - y) * d / FOCAL, -d);

// Paint is multiplied over the chosen plate texture, metal over a neutral one.
const PAINT = 0xffffff, PAINT_DARK = 0xa4acbc, PAINT_DEEP = 0x5c6478;
const IVORY = 0xe9dcbe, IVORY_LIGHT = 0xfff6dc, IVORY_DARK = 0x8d7f69;
const STEEL = 0xa9aeb4, STEEL_DARK = 0x595f68, BRASS = 0xc99a45;
const RUBBER = 0x1b1e26, BLACK = 0x07090e, RED = 0xb8392c, OCHRE = 0xc98a32;
const AMBER = 0xffa41c, TEAL = 0x35e0d2, GREEN = 0x6be36a;

// ------------------------------------------------------------ surface textures
function dataTexture(pixels, width, height, wrap) {
    const map = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 4;
    if (wrap) map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.needsUpdate = true;
    return map;
}

/** Tileable worn plate: blotches, brushing, scratches, chips and run marks. */
function* plateTextureSteps(seed, base, {chips = 26, scratches = 30, chip = [190, 176, 150]} = {}) {
    const N = 256, random = rng(seed), px = new Float32Array(N * N * 3);
    const lattice = n => {
        const values = Float32Array.from({length: n * n}, random), s = n / N;
        return (x, y) => {
            const fx = x * s, fy = y * s, ix = fx | 0, iy = fy | 0;
            let tx = fx - ix, ty = fy - iy;
            tx *= tx * (3 - 2 * tx); ty *= ty * (3 - 2 * ty);
            const row = iy * n, next = (iy + 1) % n * n, right = (ix + 1) % n;
            return mix(mix(values[row + ix], values[row + right], tx), mix(values[next + ix], values[next + right], tx), ty);
        };
    };
    const broad = lattice(6), mid = lattice(22), fine = lattice(74);
    for (let y = 0; y < N; y++) {
        if (y && !(y % 32)) yield;
        const brush = (random() - .5) * (base[0]>180 ? .095 : .035);
        for (let x = 0; x < N; x++) {
            let v = broad(x, y) * .5 + mid(x, y) * .33 + fine(x, y) * .17;
            // Few tones, like a limited palette, with a checker step between them.
            v = Math.floor(v * 9 + ((x ^ y) & 1) * .45) / 9;
            const k = .87 + (v - .5) * .5 + brush + (random() - .5) * .025, i = (y * N + x) * 3;
            px[i] = base[0] * k; px[i + 1] = base[1] * k; px[i + 2] = base[2] * (k * .96 + .03);
        }
    }
    yield;
    // The alpha of these opaque plates records where a chip reaches metal.
    const out = new Uint8Array(N * N * 4).fill(255);
    const put = (x, y, c, a = 1, bare = false) => {
        const pixel = ((y | 0) % N + N) % N * N + ((x | 0) % N + N) % N;
        const i = pixel * 3;
        if (bare) out[pixel * 4 + 3] = 0;
        for (let k = 0; k < 3; k++) px[i + k] = mix(px[i + k], c[k], a);
    };
    const light = base.map(v => Math.min(255, v * 1.5 + 14)), dark = base.map(v => v * .42);
    for (let n = 0; n < scratches; n++) {
        let x = random() * N, y = random() * N;
        const a = random() * 6.28, length = 5 + random() * 20, strength = .22 + random() * .4;
        for (let i = 0; i < length; i++, x += Math.cos(a), y += Math.sin(a)) {
            put(x, y, light, strength); put(x, y - 1, dark, strength * .5);
        }
    }
    for (let n = 0; n < 12; n++) { // run marks below fasteners and seams
        const x = random() * N, y = random() * N, length = 10 + random() * 34;
        for (let i = 0; i < length; i++) put(x + (i > length * .6 ? 1 : 0), y - i, [70, 48, 36], .26 * (1 - i / length));
    }
    for (let n = 0; n < chips; n++) {
        const x0 = random() * N, y0 = random() * N, w = 1 + random() * 5, h = 1 + random() * 2.2;
        for (let y = -Math.ceil(h) - 1; y <= h + 1; y++) for (let x = -Math.ceil(w) - 1; x <= w + 1; x++) {
            const r = Math.hypot(x / w, y / h) + random() * .5;
            if (r < .95) put(x0 + x, y0 + y, y > h * .3 ? [104, 80, 64] : chip, .85, true);
            else if (r < 1.35 && y < 0) put(x0 + x, y0 + y, dark, .6);
        }
    }
    yield;
    packPlate(px, out);
    return dataTexture(out, N, N, true);
}

function packPlate(pixels, out) {
    for (let i = 0, j = 0; i < pixels.length; i += 3, j += 4) {
        out[j] = clamp(pixels[i], 0, 255);
        out[j+1] = clamp(pixels[i+1], 0, 255);
        out[j+2] = clamp(pixels[i+2], 0, 255);
    }
}

/** Chamfer strip. Row 0 is the ridge beside the face, where paint wears first. */
function edgeTexture(base) {
    const W = 512, H = 8, random = rng(907), out = new Uint8Array(W * H * 4);
    const rows = [1.95, 1.38, 1.26, 1.2, 1.14, 1.06, .88, .42];
    let wear = 0, target = 0, deep = 0;
    for (let x = 0; x < W; x++) {
        if (random() < .1) target = random() ** 1.6;
        if (random() < .013) deep = 3 + random() * 11;
        wear += (target - wear) * .3; deep--;
        const depth = deep > 0 ? 2 + random() * 3.2 : wear > .4 ? 1 : 0;
        for (let y = 0; y < H; y++) {
            const k = rows[y] * (.95 + random() * .1), i = (y * W + x) * 4;
            let c = [base[0] * k, base[1] * k, base[2] * k];
            if (y < depth) c = y + 1 >= depth && depth > 2 ? [98, 78, 66] : [208 - y * 12, 194 - y * 13, 166 - y * 13];
            for (let n = 0; n < 3; n++) out[i + n] = clamp(c[n], 0, 255);
            out[i + 3] = y < depth ? 0 : 255;
        }
    }
    const map = dataTexture(out, W, H, false);
    map.wrapS = THREE.RepeatWrapping;
    return map;
}

// A 3 x 5 stencil face for the engraved plates, rows from the top in octal.
const FONT = {A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247',
    0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', '-': '00700', '.': '00002', '/': '11244', '+': '02720', '!': '22202', ' ': '00000'};

// Engraved switch type. Draw each outline once at display resolution, in
// the same fixed seat projection as the metal behind it. The holes in A, P,
// D and R stay open even when the flight buffer runs at half resolution.
const LEGEND = {
    A:'M0 7V1L1 0H4L5 1V7H3.9V4.4H1.1V7ZM1.1 3.3H3.9V1.4L3.6 1.1H1.4L1.1 1.4Z',
    D:'M0 0H3.5L5 1.5V5.5L3.5 7H0ZM1.15 1.1V5.9H3.1L3.85 5.15V1.85L3.1 1.1Z',
    E:'M0 0H5V1.1H1.15V2.9H4.2V4H1.15V5.9H5V7H0Z',
    I:'M.5 0H4.5V1.1H3.1V5.9H4.5V7H.5V5.9H1.9V1.1H.5Z',
    L:'M0 0H1.2V5.9H5V7H0Z',
    M:'M0 7V0H1.2L2.5 2.8L3.8 0H5V7H3.9V2.5L2.8 4.8H2.2L1.1 2.5V7Z',
    P:'M0 7V0H4L5 1V3.3L4 4.3H1.15V7ZM1.15 1.1V3.2H3.55L3.85 2.9V1.4L3.55 1.1Z',
    R:'M0 7V0H4L5 1V3.2L4 4.2H3.4L5.2 7H3.8L2.1 4.2H1.15V7ZM1.15 1.1V3.1H3.55L3.85 2.8V1.4L3.55 1.1Z',
    T:'M0 0H5V1.1H3.1V7H1.9V1.1H0Z',
    V:'M0 0H1.2V2.3L2.5 5.5L3.8 2.3V0H5V2.5L3.1 7H1.9L0 2.5Z',
    X:'M0 0H1.35L2.5 2.4L3.75 0H5L3.2 3.45L5.1 7H3.75L2.5 4.5L1.2 7H-.1L1.8 3.45Z',
};

/** Printed plates, dial faces and paper, packed on one opaque sheet. */
class PrintSheet {
    constructor() {
        this.size = 256; this.x = this.y = this.row = 0; this.known = new Map();
        this.pixels = new Uint8Array(256 * 256 * 4).fill(255);
    }
    /** Reserve a cell and return its painter, with y counted down from the top. */
    cell(w, h) {
        if (this.x + w + 1 > 256) { this.x = 0; this.y += this.row + 1; this.row = 0; }
        const cell = {x: this.x, y: this.y, w, h};
        if (this.y + h > 256) throw new Error('Hestia print sheet is full');
        this.x += w + 1; this.row = Math.max(this.row, h);
        cell.put = (x, y, c) => {
            if (x < 0 || y < 0 || x >= w || y >= h) return;
            const i = ((cell.y + (y | 0)) * 256 + cell.x + (x | 0)) * 4;
            this.pixels[i] = c >> 16; this.pixels[i + 1] = c >> 8 & 255; this.pixels[i + 2] = c & 255;
        };
        cell.fill = c => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cell.put(x, y, c); };
        cell.text = (text, x, y, c) => {
            for (const ch of text) {
                [...FONT[ch] ?? FONT['-']].forEach((bits, r) => { for (let b = 0; b < 3; b++) if (+bits >> 2 - b & 1) cell.put(x + b, y + r, c); });
                x += 4;
            }
        };
        return cell;
    }
    label(text, ink = 0xe9dcb8, back = 0x10141d, rim = 0x3b4456) {
        const key = `${text}|${ink}|${back}`;
        if (this.known.has(key)) return this.known.get(key);
        const c = this.cell(text.length * 4 + 3, 9);
        c.fill(back);
        for (let x = 0; x < c.w; x++) { c.put(x, 0, rim); c.put(x, 8, 0x05070b); }
        c.text(text, 2, 2, ink);
        this.known.set(key, c);
        return c;
    }
    dial(kind) {
        const key = `dial:${kind}`;
        if (this.known.has(key)) return this.known.get(key);
        const n = 41, c = this.cell(n, n), m = 20;
        c.fill(0x0c1017);
        for (let i = 0; i <= 90; i++) { // coloured arc over a 270 degree scale
            const a = (225 - i * 3) * Math.PI / 180, f = i / 90;
            const zone = kind === 'pressure' ? f > .8 ? 0xd8432f : f > .62 ? 0xe5a32c : f > .2 ? 0x4c9a72 : 0 : f < .18 ? 0xd8432f : f < .34 ? 0xe5a32c : 0;
            if (zone) c.put(m + Math.cos(a) * 14.6, m - Math.sin(a) * 14.6, zone);
        }
        for (let i = 0; i <= 20; i++) {
            const a = (225 - i * 13.5) * Math.PI / 180, major = i % 5 === 0;
            for (let r = major ? 12 : 15; r < 18; r += .5) c.put(m + Math.cos(a) * r, m - Math.sin(a) * r, major ? 0xf0e4c4 : 0x9a957f);
        }
        const caption = kind === 'pressure' ? 'BAR' : 'V28';
        c.text(caption, m - 5, 28, 0xc9bd98);
        this.known.set(key, c);
        return c;
    }
    /** A creased checklist card, some of it already ticked off. */
    card() {
        const c = this.cell(38, 50), random = rng(55);
        c.fill(0xd8cba6);
        for (let y = 0; y < 50; y++) for (let x = 0; x < 38; x++) if (random() < .12) c.put(x, y, 0xcbbd95);
        for (let x = 0; x < 38; x++) { c.put(x, 26, 0xb7a87f); c.put(x, 27, 0xe8ddbd); }
        for (let y = 0; y < 9; y++) for (let x = 0; x < 38; x++) c.put(x, y, 0x3d5478);
        c.text('PRE-FLT', 5, 2, 0xf1e7c9);
        for (let i = 0; i < 7; i++) {
            const y = 13 + i * 5, w = 13 + random() * 13;
            for (let x = 0; x < w; x++) if (random() > .12) c.put(9 + x, y, 0x4a4638);
            for (let s = 0; s < 3; s++) { c.put(3 + s, y - 1, 0x6b6450); c.put(3 + s, y + 1, 0x6b6450); }
            if (i < 5) { c.put(3, y, 0xb0382a); c.put(4, y + 1, 0xb0382a); c.put(5, y, 0xb0382a); c.put(6, y - 1, 0xb0382a); c.put(7, y - 2, 0xb0382a); }
        }
        return c;
    }
    hazard() {
        const c = this.cell(64, 8), random = rng(9);
        for (let y = 0; y < 8; y++) for (let x = 0; x < 64; x++) c.put(x, y, random() < .06 ? 0x6b6250 : (x + y & 15) < 8 ? 0xc9922f : 0x15171c);
        return c;
    }
    scale() { // graduations beside the throttle slots
        const c = this.cell(11, 61);
        c.fill(0x131823);
        for (let i = 0; i <= 12; i++) for (let x = 0; x < (i % 3 ? 5 : 9); x++) c.put(1 + x, i * 5, i < 2 ? 0xe5a32c : 0xd9cda9);
        return c;
    }
    texture() {
        // DataTexture rows start at the bottom.
        const out = new Uint8Array(this.pixels.length), stride = 1024;
        for (let y = 0; y < 256; y++) out.set(this.pixels.subarray(y * stride, (y + 1) * stride), (255 - y) * stride);
        return dataTexture(out, 256, 256, false);
    }
}

// ------------------------------------------------------------------ geometry
const signedArea = poly => poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
const ccw = poly => signedArea(poly) < 0 ? poly.slice().reverse() : poly;
/** Offset a counter-clockwise polygon inwards (negative values grow it). */
const inset = (poly, d) => poly.map((p, i) => {
    const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length];
    const e = [p[0] - a[0], p[1] - a[1]], f = [b[0] - p[0], b[1] - p[1]];
    const el = Math.hypot(...e) || 1, fl = Math.hypot(...f) || 1;
    const n1 = [-e[1] / el, e[0] / el], n2 = [-f[1] / fl, f[0] / fl];
    const k = d / Math.max(.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
});
const lift = (poly, z) => poly.map(p => [p[0], p[1], z]);
const circle = (r, sides, z = 0, x = 0, y = 0, turn = 0) => Array.from({length: sides}, (_, i) => {
    const a = i / sides * Math.PI * 2 + turn; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
});
/** Rectangle with cut corners (tl, tr, br, bl), y up, counter-clockwise. */
const cut = (x0, y0, x1, y1, c = 3) => {
    const [tl, tr, br, bl] = Array.isArray(c) ? c : [c, c, c, c];
    return [[x0 + bl, y0], [x1 - br, y0], [x1, y0 + br], [x1, y1 - tr], [x1 - tr, y1], [x0 + tl, y1], [x0, y1 - tl], [x0, y0 + bl]];
};
const box = (w, h, c = 2) => cut(-w / 2, -h / 2, w / 2, h / 2, c);

// The pilot's eye never moves relative to the frame. Only reject a whole
// face beyond a common edge. A long strut may span the entire viewport.
function outsideSeat(points,count){
    let edges=15;
    for(let i=0;i<count && edges;i++){
        const {x,y,z}=points[i],w=-(CX+1)*z,h=-(CY+1)*z;
        edges&=(x*FOCAL>w?1:x*FOCAL< -w?2:0)|(y*FOCAL>h?4:y*FOCAL< -h?8:0);
    }
    return edges!==0;
}

class Deck {
    constructor() {
        this.parts = Object.fromEntries(['paint', 'edge', 'metal', 'print', 'light', 'veil'].map(k => [
            k, {position: [], normal: [], uv: [], color: [], indices: [], lit: k !== 'light' && k !== 'veil'},
        ]));
        this.corners = [];
        this.normal = V(0,0,0);
        this.edge = V(0,0,0);
        this.finishes = {paint: [], edge: [], metal: []};
        this.finish = 'frame';
        this.sheet = new PrintSheet();
        this.legends = [];
        this.random = rng(417);
        this.matrix = new THREE.Matrix4();
        this.moving = false;
        this.levers = []; this.indicators = []; this.glints = [];
        this.offset = [0, 0];
    }
    /** Build inside a child coordinate system. */
    within(matrix, build) {
        const previous = this.matrix;
        this.matrix = previous.clone().multiply(matrix);
        this.offset = [this.random(), this.random()];
        build(); this.matrix = previous;
    }
    move(x, y, z, build, turn = 0) {
        this.within(new THREE.Matrix4().makeRotationZ(turn).setPosition(x, y, z), build);
    }
    tilt(x, y, z, angle, build) {
        this.within(new THREE.Matrix4().makeRotationX(angle).setPosition(x, y, z), build);
    }
    lever(key,build){
        const metal=this.parts.metal,start=metal.position.length;
        this.moving=true;
        build();
        this.moving=false;
        this.levers.push({key,start,pivot:this.matrix.clone(),position:metal.position.slice(start),normal:metal.normal.slice(start)});
    }
    /** One flat facet from local corners. Faces turned well away are dropped. */
    facet(kind, corners, colors, uvs) {
        const e = this.matrix.elements, p = this.corners, count = corners.length;
        for (let i = 0; i < count; i++) {
            const q = corners[i], x = q[0], y = q[1], z = q[2];
            (p[i] ??= V(0,0,0)).set(
                e[0] * x + e[4] * y + e[8] * z + e[12],
                e[1] * x + e[5] * y + e[9] * z + e[13],
                e[2] * x + e[6] * y + e[10] * z + e[14]);
        }
        const edge = this.edge.subVectors(p[count - 1], p[0]);
        const n = this.normal.subVectors(p[1], p[0]).cross(edge);
        if (n.lengthSq() < 1e-8) n.subVectors(p[2], p[0]).cross(edge);
        const size = n.length();
        if (size < 1e-4) return;
        n.x /= size; n.y /= size; n.z /= size;
        const mx = p[0].x + p[2].x, my = p[0].y + p[2].y, mz = p[0].z + p[2].z;
        const facing=n.x*mx+n.y*my+n.z*mz;
        if(facing>0 && facing>.14*Math.hypot(mx,my,mz))return;
        // Cull the fixed metal fittings only. The paint and edge batches
        // retain the authored port/starboard colour runs on every hull.
        if(kind==='metal' && !this.moving){
            // A twisted quad can still show its second triangle. Check the
            // actual winding of both halves before dropping it.
            if(facing>.1 && (count===3 || (count===4 &&
                edge.crossVectors(p[1],p[2]).dot(p[0])>0 &&
                edge.crossVectors(p[2],p[3]).dot(p[0])>0)))return;
            if(outsideSeat(p,count))return;
        }
        const part = this.parts[kind], ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        // Keep contiguous factory colour runs, without adding GPU attributes
        // or splitting the six batches. Give each visible face a single side.
        const zone = kind === 'paint' || kind === 'edge' ? this.finish : kind === 'metal' && colors[0].finish;
        if (zone) {
            const ranges = this.finishes[kind], last = ranges[ranges.length - 1];
            const start = part.color.length, end = start + count * 3;
            const port = mx < -24;
            if (last && last.end === start && last.zone === zone && last.port === port) last.end = end;
            else ranges.push({start, end, zone, port});
        }
        // A light bias baked over the scene lights keeps upper faces clear.
        const bias = kind === 'light' || kind === 'veil' || kind === 'print' ? 1 : clamp(.96 + n.y * .2, .74, 1.14);
        // Share corners only inside a single flat face. Adjacent faces may
        // have a sharp normal, a different finish or a moving switch.
        const first = part.position.length / 3, scale = 1 / (256 * TEXEL);
        const front = az >= ax && az >= ay, side = !front && ay < ax;
        for (let k = 0; k < count; k++) {
            const q = p[k], c = colors[k] ?? colors[0];
            part.position.push(q.x, q.y, q.z);
            if (part.lit) {
                part.normal.push(n.x, n.y, n.z);
                if (uvs) part.uv.push(uvs[k][0], uvs[k][1]);
                else part.uv.push((side ? q.z : q.x) * scale + this.offset[0],
                    (front || side ? q.y : q.z) * scale + this.offset[1]);
            }
            part.color.push(c[0] * bias, c[1] * bias, c[2] * bias);
            if (kind === 'veil') part.color.push(c[3] ?? 0);
        }
        for (let i = 1; i < count - 1; i++) part.indices.push(first, first + i, first + i + 1);
    }
    /** Skin between two loops of equal length: a is outer or lower, b inner or upper. */
    loft(kind, a, b, ca = PAINT, cb = ca) {
        const A = kind === 'veil' ? ca : rgb(ca), B = kind === 'veil' ? cb : rgb(cb);
        let run = this.offset[0];
        for (let i = 0; i < a.length; i++) {
            const j = (i + 1) % a.length, quad = [a[i], a[j], b[j], b[i]];
            let uvs;
            if (kind === 'edge') {
                const step = Math.hypot(a[j][0] - a[i][0], a[j][1] - a[i][1], a[j][2] - a[i][2]) / (512 * TEXEL);
                uvs = [[run, 1], [run + step, 1], [run + step, 0], [run, 0]]; run += step;
            }
            this.facet(kind, quad, [A, A, B, B], uvs);
        }
    }
    cap(kind, loop, color = PAINT, z) {
        const points = loop.map(p => V(p[0], p[1], 0)), c = rgb(color);
        for (const f of THREE.ShapeUtils.triangulateShape(points, [])) this.facet(kind, f.map(i => [loop[i][0], loop[i][1], z ?? loop[i][2]]), [c]);
    }
    /** Contact shadow (or lamp glow) fading out around a footprint. */
    halo(loop, width, z, inner, outer = [0, 0, 0, 0]) {
        this.loft('veil', lift(inset(loop, -width), z), lift(loop, z), outer, inner);
    }
    /** Chamfered plate on the local XY plane, with a dark outline where it lands. */
    plate(poly, height, {z = 0, bevel = 3, color = PAINT, kind = 'paint', shadow = 7, line = 1.3, edge, rise = .8, low = 1} = {}) {
        poly = ccw(poly);
        const top = inset(poly, bevel), shoulder = z + height - bevel * rise;
        if (shadow) this.halo(inset(poly, -line), shadow, z + .9, [0, 0, 0, .5]);
        if (line) this.loft('metal', lift(inset(poly, -line), z + .6), lift(poly, z + .6), BLACK);
        if (shoulder > z) this.loft(kind, lift(poly, z), lift(poly, shoulder), dim(color, .42 * low), dim(color, .62));
        if (kind === 'paint') this.loft('edge', lift(poly, shoulder), lift(top, z + height), edge ?? color);
        else this.loft(kind, lift(poly, shoulder), lift(top, z + height), edge ?? dim(color, 1.12), edge ?? dim(color, 1.4));
        this.cap(kind, top, color, z + height);
    }
    /** Sunken tray: outline, dark walls and floor. */
    tray(poly, depth, {z = 0, floor = PAINT_DEEP, kind = 'paint', rim = 2.4} = {}) {
        poly = ccw(poly);
        this.loft('edge', lift(poly, z + .7), lift(inset(poly, rim), z + 1.6), PAINT_DARK);
        const lip = inset(poly, rim), bottom = inset(poly, rim + depth * .35);
        this.loft('metal', lift(lip, z + 1.6), lift(bottom, z + .8), BLACK);
        this.cap(kind, bottom, floor, z + .8);
        this.loft('veil', lift(bottom, z + 1.5), lift(inset(bottom, Math.min(7, depth + 2)), z + 1.5), [0, 0, 0, .55], [0, 0, 0, 0]);
    }
    cylinder(r0, r1, z0, z1, sides, color, {top = color, turn = 0, base = .55, kind = 'metal'} = {}) {
        this.loft(kind, circle(r0, sides, z0, 0, 0, turn), circle(r1, sides, z1, 0, 0, turn), dim(color, base), color);
        if (top !== null) this.cap(kind, circle(r1, sides, z1, 0, 0, turn), top);
    }
    bolt(x, y, z = 0, r = 3.6, color = STEEL) {
        this.move(x, y, z, () => {
            this.loft('metal', circle(r + 1.5, 8, .7), circle(r, 8, .7), BLACK);
            this.loft('metal', circle(r, 8, .7), circle(r * .72, 8, 2.2), dim(color, .6), dim(color, 1.25));
            this.cap('metal', circle(r * .72, 8, 2.2), color);
            for (const [w, h] of [[r * 1.1, r * .3], [r * .3, r * 1.1]]) this.cap('metal', lift(box(w, h, .05), 2.5), BLACK);
        }, this.random() * 1.5);
    }
    rivet(x, y, z = 0, r = 2.1, color = 0x71809c) {
        this.move(x, y, z, () => {
            this.loft('metal', circle(r + 1, 6, .7), circle(r, 6, .8), BLACK);
            this.loft('metal', circle(r, 6, .8), circle(r * .45, 6, 1.9), dim(color, .7), dim(color, 1.2));
            this.cap('metal', circle(r * .45, 6, 1.9), dim(color, 1.35));
        });
    }
    /** Printed plate. The cell is in texels, so all lettering shares one size. */
    legend(text,x,y,z,scale) {
        const w=(14*text.length+3)*scale, h=21*scale;
        this.move(x,y,z,()=>{
            this.loft('metal',lift(box(w+2,h+2,1),.6),lift(box(w,h,1),1),BLACK);
            this.facet('light',[[-w/2,-h/2,1.2],[w/2,-h/2,1.2],[w/2,h/2,1.2],[-w/2,h/2,1.2]],[rgb(0x050c14)]);
            // Project the centre and axes of this small rigid face once.
            // No camera readback or per-frame DOM position updates.
            const project=(x,y)=>{
                const p=V(x,y,1.2).applyMatrix4(this.matrix);
                return [CX-FOCAL*p.x/p.z,CY+FOCAL*p.y/p.z];
            };
            const [cx,cy]=project(0,0),[right,ry]=project(2*scale,0),[bx,bottom]=project(0,-1.92*scale);
            const matrix=[right-cx,ry-cy,bx-cx,bottom-cy,cx,cy].map(n=>n.toFixed(4));
            const advance=6.7, left=-((text.length-1)*advance+5)/2;
            const transform=`matrix(${matrix.join(' ')}) translate(${left} -3.5)`;
            this.legends.push({text,transform,advance,letters:[...text].map(letter=>LEGEND[letter])});
        });
    }
    print(cell, x, y, z = 0, scale = 1.15, turn = 0) {
        const w = cell.w * scale / 2, h = cell.h * scale / 2;
        this.move(x, y, z, () => {
            this.loft('metal', lift(box(w * 2 + 2, h * 2 + 2, .6), .6), lift(box(w * 2, h * 2, .6), 1), BLACK);
            this.facet('print', [[-w, -h, 1.2], [w, -h, 1.2], [w, h, 1.2], [-w, h, 1.2]], [rgb(0xffffff)], this.cellUv(cell));
        }, turn);
    }
    cellUv({x, y, w, h}) {
        const a = x / 256, b = (x + w) / 256, t = 1 - y / 256, l = 1 - (y + h) / 256;
        return [[a, l], [b, l], [b, t], [a, t]];
    }
    /** Lit lens in a dark surround, with its glow on the metal around it. */
    lamp(x, y, z, w, h, color = AMBER, on = true) {
        const c = rgb(color);
        this.move(x, y, z, () => {
            this.loft('metal', lift(box(w + 7, h + 7, 2.5), .7), lift(box(w + 4, h + 4, 2), 3), dim(STEEL_DARK, .35), dim(STEEL_DARK, .8));
            this.loft('metal', lift(box(w + 4, h + 4, 2), 3), lift(box(w, h, 1), 1.6), BLACK);
            const rim = lift(box(w, h, 1), 1.8), core = lift(box(w * .62, h * .42, .6), 2.2), k = on ? 1 : .09;
            this.loft('light', rim, core, dim(c, .3 * k), c.map(v => (v * .85 + .06) * k));
            this.cap('light', core, c.map(v => (v * .92 + .16) * k));
            if (on) { // three rings approximate a round falloff
                const ring = grow => lift(box(w + 5 + grow * 2, h + 5 + grow * 2, 2 + grow), 3.4), tone = v => [...c.map(q => q * v), 0];
                this.loft('veil', ring(4), ring(0), tone(.045), tone(.1));
                this.loft('veil', ring(10), ring(4), tone(.012), tone(.045));
                this.loft('veil', ring(18), ring(10), tone(0), tone(.012));
            }
        });
    }
    toggle(x, y, z, up = true, s = 1, color = STEEL) {
        this.move(x, y, z, () => {
            this.halo(circle(6 * s, 8), 5 * s, .9, [0, 0, 0, .55]);
            this.cylinder(6 * s, 5.4 * s, .7, 3 * s, 6, STEEL_DARK, {turn: .3});
            this.cylinder(3.7 * s, 3.3 * s, 3 * s, 5.6 * s, 8, STEEL);
            this.tilt(0, 0, 5 * s, up ? -.75 : .55, () => {
                this.cylinder(1.5 * s, 2.5 * s, 0, 12 * s, 7, color, {top: null});
                this.cylinder(2.5 * s, 1.3 * s, 12 * s, 14 * s, 7, dim(color, 1.2), {base: .9});
            });
        });
    }
    guard(x, y, z, s = 1, open = false) {
        this.move(x, y, z, () => {
            this.plate(box(17 * s, 25 * s, 2), 2.4, {kind: 'metal', color: STEEL_DARK, bevel: 1, shadow: 5});
            if (open) this.toggle(0, -4 * s, 2.4, true, s * .85);
            this.tilt(0, 9 * s, 4, open ? 1.25 : -.12, () => {
                this.plate(cut(-6.4 * s, -17 * s, 6.4 * s, 1.5 * s, [1, 1, 3, 3]), 8 * s, {kind: 'metal', color: RED, bevel: 2, shadow: 0, line: 0});
                this.cap('metal', lift(cut(-3.4 * s, -14 * s, 3.4 * s, -9 * s, .8), 8.4 * s), dim(RED, .42));
            });
            this.move(0, 10 * s, 5, () => this.plate(box(15 * s, 3.4 * s, 1), 2, {kind: 'metal', color: STEEL, bevel: .8, shadow: 0, line: 0}));
        });
    }
    knob(x, y, z, r = 8, angle = .6, color = 0x2b303b) {
        this.move(x, y, z, () => {
            this.halo(circle(r * 1.25, 12), r * .8, .9, [0, 0, 0, .6]);
            this.cylinder(r * 1.25, r * 1.18, .7, 2.4, 12, STEEL, {top: dim(STEEL, .8)});
            const ribs = z => Array.from({length: 20}, (_, i) => { const a = i / 20 * Math.PI * 2, q = i % 2 ? r : r * .88; return [Math.cos(a) * q, Math.sin(a) * q, z]; });
            this.loft('metal', ribs(2.4), ribs(9), dim(color, .6), dim(color, 1.5));
            this.loft('metal', ribs(9), circle(r * .72, 20, 10.6), dim(color, 1.9), dim(color, 1.7));
            this.cap('metal', circle(r * .72, 20, 10.6), dim(color, 1.25));
            this.cap('light', lift(cut(-r * .1, r * .12, r * .1, r * .92, .1), 11), dim(IVORY_LIGHT, .8));
        }, -angle);
    }
    breaker(x, y, z, out = false, s = 1) {
        this.move(x, y, z, () => {
            this.halo(circle(4.6 * s, 8), 3.5 * s, .9, [0, 0, 0, .55]);
            this.cylinder(4.6 * s, 4.2 * s, .7, 2.2, 8, STEEL_DARK);
            this.cylinder(3 * s, 3 * s, 2.2, out ? 9 : 5, 8, out ? IVORY : 0x20242d, {top: 0x363c49});
        });
    }
    gauge(x, y, z, r, kind, value) {
        const n = 20;
        this.move(x, y, z, () => {
            this.halo(circle(r + 2, n), 8, .9, [0, 0, 0, .6]);
            this.loft('metal', circle(r + 2, n, .7), circle(r + 1, n, 5), dim(STEEL_DARK, .4), STEEL_DARK);
            this.loft('metal', circle(r + 1, n, 5), circle(r - 2, n, 6.4), STEEL, dim(IVORY_LIGHT, .85));
            this.loft('metal', circle(r - 2, n, 6.4), circle(r - 3.4, n, 2), BLACK);
            const face = circle(r - 3.4, n, 2), cell = this.sheet.dial(kind);
            const uv = p => [(cell.x + cell.w * (.5 + p[0] / (r - 3.4) * .47)) / 256, 1 - (cell.y + cell.h * (.5 - p[1] / (r - 3.4) * .47)) / 256];
            const center = [0, 0, 2];
            face.forEach((p, i) => { const q = face[(i + 1) % n]; this.facet('print', [center, p, q], [rgb(0xffffff)], [uv(center), uv(p), uv(q)]); });
            this.move(0, 0, 0, () => this.cap('light', [[-1, -r * .2, 3.4], [1, -r * .2, 3.4], [.4, r * .72, 3.4], [-.4, r * .72, 3.4]], 0xf2a13a), (225 - value * 270) * Math.PI / 180 - Math.PI / 2);
            this.cylinder(2.2, 1.6, 2, 4.4, 8, STEEL_DARK);
            this.loft('veil', circle(r - 3.4, n, 4.6), circle(r * .45, n, 4.6), [0, 0, 0, .5], [0, 0, 0, 0]);
        });
    }
    /** Louvred vent: bolted frame, black throat and angled slats. */
    vent(poly4, z, slats, {frame = 3.5, color = PAINT_DARK} = {}) {
        const poly = ccw(poly4), throat = inset(poly, frame);
        this.halo(inset(poly, -1.2), 5, z + .9, [0, 0, 0, .5]);
        this.loft('metal', lift(inset(poly, -1.2), z + .6), lift(poly, z + .6), BLACK);
        this.loft('edge', lift(poly, z + .8), lift(inset(poly, frame * .45), z + 3.4), color);
        this.loft('paint', lift(inset(poly, frame * .45), z + 3.4), lift(throat, z + 3), color);
        this.loft('metal', lift(throat, z + 3), lift(inset(throat, 1), z + .7), BLACK);
        this.cap('metal', throat, dim(BLACK, .6), z + .7);
        const ys = throat.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), step = (y1 - y0) / slats;
        const span = y => { // clip a slat to the opening
            const xs = [];
            throat.forEach((p, i) => { const q = throat[(i + 1) % throat.length]; if ((p[1] - y) * (q[1] - y) < 0) xs.push(mix(p[0], q[0], (y - p[1]) / (q[1] - p[1]))); });
            return [Math.min(...xs), Math.max(...xs)];
        };
        for (let i = 0; i < slats; i++) {
            const lo = y0 + step * (i + .22), hi = y0 + step * (i + .8), [a, b] = span(lo), [c, d] = span(hi);
            if (!Number.isFinite(a + b + c + d)) continue;
            this.facet('metal', [[a, lo, z + 1], [b, lo, z + 1], [d, hi, z + 2.7], [c, hi, z + 2.7]], [dim(0x3c4a66, .45), dim(0x3c4a66, .45), dim(0x5b6e94, 1.1), dim(0x5b6e94, 1.1)]);
        }
    }
    /** Hose or conduit through world points. */
    tube(points, radius, color, {sides = 7, steps = 18, kind = 'metal', bands = 0, bandColor = STEEL} = {}) {
        const curve = new THREE.CatmullRomCurve3(points), frames = curve.computeFrenetFrames(steps, false);
        const angles = Array.from({length: sides}, (_, i) => i / sides * Math.PI * 2);
        const cos = angles.map(Math.cos), sin = angles.map(Math.sin);
        const ring = (c, r, f) => {
            const n = frames.normals[f], b = frames.binormals[f];
            return Array.from({length: sides}, (_, i) => {
                const u = cos[i] * r, v = sin[i] * r;
                return [c.x + n.x*u + b.x*v, c.y + n.y*u + b.y*v, c.z + n.z*u + b.z*v];
            });
        };
        // A ring shares one curve sample and eye direction. Evaluate its
        // shading once per corner, then alternate the weave on each face.
        const eye = V(0,0,0).applyMatrix4(this.matrix.clone().invert());
        const rings = [], shades = [];
        for (let f = 0; f <= steps; f++) {
            const c = curve.getPointAt(f / steps), view = eye.clone().sub(c).normalize();
            const points = ring(c, radius, f);
            rings.push(points);
            shades.push(points.map(q => {
                const facing = ((q[0] - c.x) * view.x + (q[1] - c.y) * view.y + (q[2] - c.z) * view.z) / radius;
                return .3 + .95 * clamp(facing) ** 1.3;
            }));
        }
        for (let i = 0; i < steps; i++) {
            for (let n = 0; n < sides; n++) {
                const o = (n + 1) % sides, weave = (i + n) % 2 ? 1 : .86;
                this.facet(kind, [rings[i][n], rings[i][o], rings[i + 1][o], rings[i + 1][n]], [
                    dim(color, shades[i][n] * weave), dim(color, shades[i][o] * weave),
                    dim(color, shades[i + 1][o] * weave), dim(color, shades[i + 1][n] * weave)]);
            }
        }
        for (let i = 1; i <= bands; i++) {
            const f = Math.round(i / (bands + 1) * steps), t = f / steps, w = Math.min(.03, 5 / curve.getLength());
            const a = curve.getPointAt(t - w), b = curve.getPointAt(t + w);
            const left = ring(a, radius * 1.28, f), right = ring(b, radius * 1.28, f);
            this.loft(kind, left, right, bandColor);
            this.loft(kind, right, ring(b, radius * .9, f), dim(bandColor, .5));
            this.loft(kind, ring(a, radius * .9, f), left, dim(bandColor, .5));
        }
    }
    /** Local frame of a member between two world points, facing the pilot. */
    axis(a, b) {
        const x = b.clone().sub(a).normalize(), middle = a.clone().add(b).multiplyScalar(-.5);
        const z = middle.addScaledVector(x, -middle.dot(x)).normalize(), y = z.clone().cross(x);
        return new THREE.Matrix4().makeBasis(x, y, z).setPosition(a);
    }
    /** Canopy member: an eight-sided extrusion with worn ridges. */
    beam(a, b, w, depth, {bevel = .3, color = PAINT, low = PAINT_DARK, seal = true, wb = w} = {}) {
        const length = a.distanceTo(b), sections = Math.max(1, Math.round(length / 160));
        this.within(this.axis(a, b), () => {
            const section = (x, k) => {
                const h = mix(w, wb, k) / 2, c = h * 2 * bevel;
                return [[x, -h, -depth], [x, -h, -c * .7], [x, -h + c, 0], [x, h - c, 0], [x, h, -c * .7], [x, h, -depth]];
            };
            for (let n = 0; n < sections; n++) {
                const k0 = n / sections, k1 = (n + 1) / sections, p = section(length * k0, k0), q = section(length * k1, k1);
                const strip = (kind, i, c0, c1, ridge) => {
                    const u0 = length * k0 / (512 * TEXEL) + this.offset[0], u1 = length * k1 / (512 * TEXEL) + this.offset[0];
                    this.facet(kind, [p[i], q[i], q[i + 1], p[i + 1]], [c0, c0, c1, c1].map(rgb), kind === 'edge' ? ridge ? [[u0, 1], [u1, 1], [u1, 0], [u0, 0]] : [[u0, 0], [u1, 0], [u1, 1], [u0, 1]] : undefined);
                };
                strip('paint', 0, dim(low, .3), dim(low, .55));
                strip('edge', 1, dim(low, .7), low, true);
                const finish = this.finish;
                this.finish = 'spine';
                strip('paint', 2, low, color);
                this.finish = finish;
                strip('edge', 3, color, color, false);
                strip('paint', 4, dim(color, .75), dim(color, .4));
            }
            if (seal) for (const s of [-1, 1]) { // glazing gasket on both edges
                const y0 = s * (w / 2 - 1), y1 = s * (w / 2 + 2.6), y2 = s * (wb / 2 - 1), y3 = s * (wb / 2 + 2.6), z = -depth * .75;
                const q = [[0, y0, z], [length, y2, z], [length, y3, z], [0, y1, z]];
                this.facet('metal', s > 0 ? q : q.slice().reverse(), [rgb(0x0b0e15)]);
            }
        });
    }
    /** Bolted sleeve around a member, from fraction t0 to t1. */
    sleeve(a, b, t0, t1, w, {color = PAINT, kind = 'paint', bolts = 2, height = 5, z = 0} = {}) {
        const length = a.distanceTo(b), finish = this.finish;
        this.finish = 'collar';
        this.within(this.axis(a, b), () => {
            const x0 = length * t0, x1 = length * t1;
            this.plate(cut(x0, -w / 2, x1, w / 2, Math.min(4, w * .15)), height, {z: z - height * .4, bevel: 2.2, color, kind, shadow: 0});
            for (let i = 0; i < bolts; i++) this.bolt(mix(x0, x1, bolts === 1 ? .5 : .5 + (i / (bolts - 1) - .5) * .62), 0, z + height * .6, Math.min(3.6, w * .13));
        });
        this.finish = finish;
    }
}

/** Panel plane through three world points: local x runs p0 to p1, z faces the pilot. */
function panel(p0, p1, p2) {
    const x = p1.clone().sub(p0).normalize(), n = x.clone().cross(p2.clone().sub(p0)).normalize();
    if (n.dot(p0) > 0) n.negate();
    const y = n.clone().cross(x), matrix = new THREE.Matrix4().makeBasis(x, y, n).setPosition(p0), reach = n.dot(p0);
    const hit = (px, py) => {
        const ray = at(px, py, 1), p = ray.multiplyScalar(reach / n.dot(ray)).sub(p0);
        return [p.dot(x), p.dot(y)];
    };
    return {matrix, hit, poly: points => points.map(p => hit(p[0], p[1]))};
}


// The switches and lamps are ranges in the normal six shell batches.
// Moving a lever never changes the transform of its housing or the camera.
function indicator(k,key,x,y,w,h,tint,z=1){
    const light=k.parts.light.color,veil=k.parts.veil.color;
    const lens=light.length,glow=veil.length;
    k.lamp(x,y,z,w,h,tint);
    k.indicators.push({key,lens,glow,lit:light.slice(lens),halo:veil.slice(glow)});
}
function rocker(k,x,label,key,tint){
    k.legend(label,x,9,1,.84);
    indicator(k,key,x+12,-12,24,6,tint);
    k.move(x-18,-13,1,()=>{
        k.cylinder(9,8,.6,3,8,STEEL_DARK,{top:BLACK});
        k.cylinder(6,5,3,5,8,STEEL);
        // Scuffed guard rails on either side of the lever.
        for(const s of [-1,1]){
            k.plate(boxAt(s*10,0,3,21),7,{kind:'metal',color:STEEL_DARK,bevel:.9,shadow:2});
            k.cap('metal',lift(boxAt(s*10,2*s,1.5,7),7.2),STEEL);
        }
        k.move(0,0,5,()=>k.lever(key,()=>{
            k.cylinder(2.1,2.1,0,9,8,STEEL);
            k.plate(box(10,6,1),6,{z:8,kind:'metal',color:IVORY,bevel:1,shadow:0,line:0});
            k.cap('metal',lift(box(7,1,.25),14.2),OCHRE);
        }));
    });
}

const boxAt=(x,y,w,h)=>cut(x-w/2,y-h/2,x+w/2,y+h/2,.45);


// These controls always share the avionics bus, even when fitted to
// a sloping canopy, a suspended pod or an overhead switchboard.
function switchPanel(k,side,{offset=349,y=39,depth=603,corner=7,tray=0x5c697d,tint=TEAL}={}){
    const mount=new THREE.Matrix4().makeRotationY(-side*.13)
        .multiply(new THREE.Matrix4().makeRotationX(.11)).setPosition(at(927+side*offset,y,depth));
    k.within(mount,()=>{
        k.plate(box(187,64,corner),12,{z:-12,bevel:4,shadow:0});
        k.tray(box(168,55,5),4,{floor:tray});
        for(const x of [-88,88])k.bolt(x,-12,0,2.7);
        for(const x of [-76,0,76])k.plate(cut(x-1,-21,x+1,21,.4),4,{kind:'metal',color:STEEL_DARK,bevel:.6,shadow:0});
        if(side<0){
            rocker(k,-38,'XPDR','xpdr',tint);
            rocker(k,38,'DRIVE','drive',AMBER);
        }else{
            rocker(k,-38,'ARM','armed',AMBER);
            k.legend('ALERT',38,9,1,.84);
            for(const sign of [-1,1])indicator(k,'threat',38+sign*12,-12,17,8,0xff391e);
        }
    });
}
function receiver(k,tint=TEAL) {
    const radio=at(CX,32,604);
    k.move(radio.x,radio.y,radio.z,()=>{
        k.plate(box(178,52,6),12,{z:-12,bevel:4,shadow:0});
        k.tray(box(139,36,5),4,{kind:'metal',floor:BLACK});
        k.cap('light',lift(box(128,28,3),1.2),0x041822);
        // Signal trace on the receiver while a transmission is open.
        const lens=k.parts.light.color.length;
        const levels=[2,2,4,8,4,3,7,10,5,3,4,7,3,2,2];
        levels.forEach((v,i)=>k.cap('light',lift(boxAt((i-7)*4,0,2.4,v*1.35),1.4),tint));
        k.indicators.push({key:'radio',lens,lit:k.parts.light.color.slice(lens)});
        for(const sign of [-1,1]){
            k.bolt(sign*80,14,0,3.2);
            k.move(sign*79,-7,0,()=>{
                k.cylinder(8,7.5,1,6,16,STEEL_DARK,{top:RUBBER});
                k.cylinder(6,5.5,6,9,16,BLACK,{top:0x404550});
                k.plate(cut(-.8,1,.8,5,.25),.8,{z:9,kind:'metal',color:IVORY,line:0,shadow:0,bevel:.2});
            });
            indicator(k,'radio',sign*55,0,6,10,tint);
            for(let i=0;i<5;i++)k.cap('light',lift(cut(sign*39+i*2.7-5,-11,sign*39+i*2.7-4,-9,0),1.5),0x28555a);
        }
    });
}

export {
    WIDTH, HEIGHT, FOCAL, CX, CY, MIRROR, rng, clamp,
    mix, rgb, dim, enamel, V, at, PAINT, PAINT_DARK, PAINT_DEEP,
    IVORY, IVORY_LIGHT, IVORY_DARK, STEEL, STEEL_DARK, BRASS, RUBBER, BLACK,
    RED, OCHRE, AMBER, TEAL, GREEN, plateTextureSteps, edgeTexture, ccw,
    inset, lift, circle, cut, box, Deck, panel, indicator,
    rocker, boxAt, switchPanel, receiver,
};
