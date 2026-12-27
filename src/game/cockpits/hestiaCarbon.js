import * as THREE from 'three';

// Hestia ("Wanderer") static 3D cockpit interior shell — Carbon implementation.
// Projection contract: camera at origin looking -Z, focal = 900 on 1851x850 layout.
// Layout point (x, y) at depth d maps to [(x - 925.5) * d / 900, (425 - y) * d / 900, -d].

const CX = 925.5;
const CY = 425.0;
const FOCAL = 900.0;
const TAU = Math.PI * 2;

// Concord / Wayfarer industrial palette (sRGB hex, converted to linear via THREE.Color).
const PAL = Object.freeze({
  hullDeep: 0x111b27,
  hullShadow: 0x172536,
  hullBase: 0x22364d,
  hullMid: 0x2b435e,
  hullPanelA: 0x263c55,
  hullPanelB: 0x1e3045,
  hullRaised: 0x355170,
  hullEdge: 0x527396,
  hullChip: 0x7b93ab,
  cavityAO: 0x0b121a,

  ivoryShadow: 0x7d7562,
  ivoryDark: 0xa49b83,
  ivoryBase: 0xcfc6ae,
  ivoryLit: 0xe3dbc5,
  ivoryEdge: 0xf1ead8,
  ochreStripe: 0xc8963e,
  ochreDark: 0x8a6323,
  redGuard: 0xc4322d,
  redGuardLit: 0xe04b44,
  redGuardDark: 0x7d1c19,

  steelDark: 0x45505c,
  steelBase: 0x7d8b99,
  steelLit: 0xb5c2cf,
  steelBright: 0xd7e1eb,
  brassDark: 0x7a5c24,
  brassBase: 0xb89043,
  brassLit: 0xdfb968,
  copperPipe: 0x9e633c,

  rubberDark: 0x12151a,
  rubberBase: 0x1d222a,
  rubberRib: 0x2a313c,
  loomCrimson: 0x7d2e2d,
  loomSlate: 0x334b63,
  loomOlive: 0x4d5645,
  ventSlot: 0x090d13,

  glassCenter: 0x04070c,
  glassMid: 0x060b13,
  glassSheen: 0x0a1320,
  glassEdge: 0x020408,

  amberCore: 0xffcf70,
  amberWarm: 0xff9a26,
  amberDeep: 0xd96514,
  amberDome: 0xffe0a3,

  cyanCore: 0x9cf0ff,
  cyanBright: 0x32d4ff,
  emeraldPip: 0x3de08e,
});

// Project 2D layout coordinates (sx, sy) at positive depth d into camera/world 3D space.
function P(sx, sy, d) {
  const s = d / FOCAL;
  return [(sx - CX) * s, (CY - sy) * s, -d];
}

// Deterministic spatial micro-variation so broad metal planes feel hand-finished, never noisy.
function hash3(x, y, z) {
  const h = Math.sin(x * 0.0713 + y * 0.1137 + z * 0.0531) * 43758.5453;
  return h - Math.floor(h);
}

const _tmpColor = new THREE.Color();
const _colorCache = new Map();

function linearRGB(hex, mult = 1.0) {
  const q = Math.round(mult * 1000);
  const key = hex * 4096 + q;
  let cached = _colorCache.get(key);
  if (!cached) {
    _tmpColor.setHex(hex);
    cached = [
      Math.min(1.6, Math.max(0, _tmpColor.r * mult)),
      Math.min(1.6, Math.max(0, _tmpColor.g * mult)),
      Math.min(1.6, Math.max(0, _tmpColor.b * mult)),
    ];
    _colorCache.set(key, cached);
  }
  return cached;
}

function lerp3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function add3(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scale3(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function norm3(a) {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
}

// Local static geometry accumulator that merges primitives into a single indexed BufferGeometry.
class GeoBucket {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.idx = [];
  }

  vert(p, n, rgb) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(rgb[0], rgb[1], rgb[2]);
    return this.pos.length / 3 - 1;
  }

  tri(a, b, c, hex, mult = 1.0, hintNormal = null, colors = null) {
    const ab = sub3(b, a);
    const ac = sub3(c, a);
    let n = cross3(ab, ac);
    const len = Math.hypot(n[0], n[1], n[2]);
    if (len < 1e-7) return;
    n = [n[0] / len, n[1] / len, n[2] / len];
    let p1 = b;
    let p2 = c;
    let c1 = colors ? colors[1] : null;
    let c2 = colors ? colors[2] : null;
    if (hintNormal && dot3(n, hintNormal) < 0) {
      n = [-n[0], -n[1], -n[2]];
      p1 = c;
      p2 = b;
      if (colors) {
        c1 = colors[2];
        c2 = colors[1];
      }
    }
    const baseRgb = colors ? null : linearRGB(hex, mult);
    const i0 = this.vert(a, n, colors ? colors[0] : baseRgb);
    const i1 = this.vert(p1, n, colors ? c1 : baseRgb);
    const i2 = this.vert(p2, n, colors ? c2 : baseRgb);
    this.idx.push(i0, i1, i2);
  }

  quad(a, b, c, d, hex, mult = 1.0, hintNormal = null, vertMults = null) {
    const ab = sub3(b, a);
    const ad = sub3(d, a);
    let n = cross3(ab, ad);
    const len = Math.hypot(n[0], n[1], n[2]);
    if (len < 1e-7) {
      this.tri(a, b, c, hex, mult, hintNormal);
      this.tri(a, c, d, hex, mult, hintNormal);
      return;
    }
    n = [n[0] / len, n[1] / len, n[2] / len];
    let pts = [a, b, c, d];
    let ms = vertMults ? [vertMults[0], vertMults[1], vertMults[2], vertMults[3]] : null;
    if (hintNormal && dot3(n, hintNormal) < 0) {
      n = [-n[0], -n[1], -n[2]];
      pts = [a, d, c, b];
      if (ms) ms = [vertMults[0], vertMults[3], vertMults[2], vertMults[1]];
    }
    const i0 = this.vert(pts[0], n, linearRGB(hex, ms ? ms[0] : mult));
    const i1 = this.vert(pts[1], n, linearRGB(hex, ms ? ms[1] : mult));
    const i2 = this.vert(pts[2], n, linearRGB(hex, ms ? ms[2] : mult));
    const i3 = this.vert(pts[3], n, linearRGB(hex, ms ? ms[3] : mult));
    this.idx.push(i0, i1, i2, i0, i2, i3);
  }

  // Subdivided planar/warped quad with welded shared grid vertices, edge cavity AO & steel finish variation.
  panelGrid(a, b, c, d, nu, nv, hex, mult = 1.0, hintNormal = null, edgeAO = 0.16, grain = 0.03) {
    const ab = sub3(b, a);
    const ad = sub3(d, a);
    let n = norm3(cross3(ab, ad));
    let flip = false;
    if (hintNormal && dot3(n, hintNormal) < 0) {
      n = [-n[0], -n[1], -n[2]];
      flip = true;
    }
    const grid = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const left = lerp3(a, d, v);
      const right = lerp3(b, c, v);
      const row = [];
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const pt = lerp3(left, right, u);
        const border = Math.min(u, 1 - u, v, 1 - v);
        const ao = 1 - edgeAO * Math.max(0, 1 - border * 4.2);
        const g = 1 + (hash3(pt[0], pt[1], pt[2]) - 0.5) * 2 * grain;
        row.push(this.vert(pt, n, linearRGB(hex, mult * ao * g)));
      }
      grid.push(row);
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const i00 = grid[j][i];
        const i10 = grid[j][i + 1];
        const i11 = grid[j + 1][i + 1];
        const i01 = grid[j + 1][i];
        if (flip) {
          this.idx.push(i00, i01, i11, i00, i11, i10);
        } else {
          this.idx.push(i00, i10, i11, i00, i11, i01);
        }
      }
    }
  }

  toMesh(material, name) {
    const geom = new THREE.BufferGeometry();
    const vertCount = this.pos.length / 3;
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geom.setIndex(
      vertCount > 65535
        ? new THREE.Uint32BufferAttribute(this.idx, 1)
        : new THREE.Uint16BufferAttribute(this.idx, 1)
    );
    geom.computeBoundingSphere();
    const mesh = new THREE.Mesh(geom, material);
    mesh.name = name;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }
}

// Orthonormal 3D local coordinate frame on any angled panel or strut surface:
// origin + u*x + v*y + n*z (with +n pointing outward toward the cabin / pilot).
function makeFrame(origin, uDir, vDir, outwardHint = [0, 0, 1]) {
  const u = norm3(uDir);
  let n = norm3(cross3(u, vDir));
  if (dot3(n, outwardHint) < 0) n = [-n[0], -n[1], -n[2]];
  const v = norm3(cross3(n, u));
  return {
    o: origin,
    u,
    v,
    n,
    pt(x, y, z = 0) {
      return [
        origin[0] + u[0] * x + v[0] * y + n[0] * z,
        origin[1] + u[1] * x + v[1] * y + n[1] * z,
        origin[2] + u[2] * x + v[2] * y + n[2] * z,
      ];
    },
    dir(dx, dy, dz) {
      return norm3([
        u[0] * dx + v[0] * dy + n[0] * dz,
        u[1] * dx + v[1] * dy + n[1] * dz,
        u[2] * dx + v[2] * dy + n[2] * dz,
      ]);
    },
  };
}

// Build an 8-point chamfered rectangle loop in 2D screen coordinates (clockwise from top-left).
function octRect2D(x0, y0, x1, y1, ch) {
  const c = Math.max(0.2, Math.min(ch, (x1 - x0) * 0.46, (y1 - y0) * 0.46));
  return [
    [x0 + c, y0],
    [x1 - c, y0],
    [x1, y0 + c],
    [x1, y1 - c],
    [x1 - c, y1],
    [x0 + c, y1],
    [x0, y1 - c],
    [x0, y0 + c],
  ];
}

// Loft between consecutive 3D closed loops (each loop has N 3D points).
// `faceTowardCenter`: +1 if loop interior faces inward (like an inner rabbet),
// -1 if loop faces outward, 0 if front-facing (+Z toward pilot).
function loftClosedLoops(bucket, ringA, ringB, hex, mult = 1.0, normalMode = 'front', segTint = null) {
  const n = ringA.length;
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < n; i++) {
    cx += (ringA[i][0] + ringB[i][0]) * 0.5;
    cy += (ringA[i][1] + ringB[i][1]) * 0.5;
    cz += (ringA[i][2] + ringB[i][2]) * 0.5;
  }
  cx /= n;
  cy /= n;
  cz /= n;

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a0 = ringA[i];
    const a1 = ringA[j];
    const b1 = ringB[j];
    const b0 = ringB[i];
    const mid = [
      (a0[0] + a1[0] + b1[0] + b0[0]) * 0.25,
      (a0[1] + a1[1] + b1[1] + b0[1]) * 0.25,
      (a0[2] + a1[2] + b1[2] + b0[2]) * 0.25,
    ];
    let hint;
    if (normalMode === 'inward') {
      hint = norm3([cx - mid[0], cy - mid[1], (cz - mid[2]) * 0.2 + 0.35]);
    } else if (normalMode === 'outward') {
      hint = norm3([mid[0] - cx, mid[1] - cy, (mid[2] - cz) * 0.2 + 0.35]);
    } else {
      hint = [0, 0, 1];
    }
    const m = segTint ? mult * segTint(i, mid, [cx, cy, cz]) : mult;
    bucket.quad(a0, a1, b1, b0, hex, m, hint);
  }
}

// Local 3D octagonal chamfered plaque/module mounted on a LocalFrame (z=0 base -> z=h top).
function addChamferModule(bucket, frame, cx, cy, zBase, w, h, thick, chXY, bevZ, hexTop, hexBevel, hexSide) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const b = Math.min(bevZ, thick * 0.65, hw * 0.3, hh * 0.3);
  const loop2 = (inset, c) => {
    const x0 = cx - hw + inset;
    const x1 = cx + hw - inset;
    const y0 = cy - hh + inset;
    const y1 = cy + hh - inset;
    const cc = Math.max(0.15, Math.min(c, (x1 - x0) * 0.45, (y1 - y0) * 0.45));
    return [
      [x0 + cc, y1],
      [x1 - cc, y1],
      [x1, y1 - cc],
      [x1, y0 + cc],
      [x1 - cc, y0],
      [x0 + cc, y0],
      [x0, y0 + cc],
      [x0, y1 - cc],
    ];
  };
  const rBase = loop2(0, chXY).map(([x, y]) => frame.pt(x, y, zBase));
  const rShoulder = loop2(0, chXY).map(([x, y]) => frame.pt(x, y, zBase + thick - b));
  const rTop = loop2(b, Math.max(0.2, chXY - b * 0.5)).map(([x, y]) => frame.pt(x, y, zBase + thick));

  // Side walls & top bevel
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const midSide = lerp3(rBase[i], rBase[j], 0.5);
    const center = frame.pt(cx, cy, zBase);
    const outHint = norm3(add3(sub3(midSide, center), scale3(frame.n, 0.25)));
    const topBias = i === 0 ? 1.12 : i === 4 ? 0.82 : i === 7 || i === 1 ? 1.05 : 0.92;
    if (thick - b > 0.05) {
      bucket.quad(rBase[i], rBase[j], rShoulder[j], rShoulder[i], hexSide, topBias * 0.92, outHint);
    }
    const bevHint = norm3(add3(outHint, frame.n));
    bucket.quad(rShoulder[i], rShoulder[j], rTop[j], rTop[i], hexBevel, topBias * 1.08, bevHint);
  }

  // Cap top octagon as 6 triangles around center
  const cTop = frame.pt(cx, cy, zBase + thick);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    bucket.tri(cTop, rTop[i], rTop[j], hexTop, 1.0, frame.n);
  }
}

// Recessed tray / pocket on a LocalFrame (sinks from zBase down to zBase - depth).
function addRecessedPocket(bucketWall, bucketFloor, frame, cx, cy, zBase, w, h, depth, chXY, hexLip, hexFloor) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const inset = Math.min(depth * 0.7, hw * 0.22, hh * 0.22);
  const loop2 = (ins, c) => {
    const x0 = cx - hw + ins;
    const x1 = cx + hw - ins;
    const y0 = cy - hh + ins;
    const y1 = cy + hh - ins;
    const cc = Math.max(0.15, Math.min(c, (x1 - x0) * 0.45, (y1 - y0) * 0.45));
    return [
      [x0 + cc, y1],
      [x1 - cc, y1],
      [x1, y1 - cc],
      [x1, y0 + cc],
      [x1 - cc, y0],
      [x0 + cc, y0],
      [x0, y0 + cc],
      [x0, y1 - cc],
    ];
  };
  const rRim = loop2(0, chXY).map(([x, y]) => frame.pt(x, y, zBase));
  const rFloor = loop2(inset, Math.max(0.15, chXY - inset * 0.5)).map(([x, y]) => frame.pt(x, y, zBase - depth));
  const center = frame.pt(cx, cy, zBase - depth);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const mid = lerp3(rFloor[i], rFloor[j], 0.5);
    const inHint = norm3(add3(sub3(center, mid), scale3(frame.n, 0.5)));
    const shade = i === 4 ? 1.06 : i === 0 ? 0.72 : 0.86;
    bucketWall.quad(rRim[i], rRim[j], rFloor[j], rFloor[i], hexLip, shade, inHint);
    bucketFloor.tri(center, rFloor[i], rFloor[j], hexFloor, 0.92, frame.n);
  }
}

// Machined 6-sided socket-head bolt with recessed dark countersink collar.
function addHexBolt(alloyB, darkB, frame, cx, cy, zBase, r = 2.4, h = 1.6, hexMetal = PAL.steelBase) {
  const sides = 6;
  const washerR = r * 1.38;
  const cWash = frame.pt(cx, cy, zBase + 0.18);
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * TAU + Math.PI / 6;
    const a1 = ((i + 1) / sides) * TAU + Math.PI / 6;
    const w0 = frame.pt(cx + Math.cos(a0) * washerR, cy + Math.sin(a0) * washerR, zBase + 0.18);
    const w1 = frame.pt(cx + Math.cos(a1) * washerR, cy + Math.sin(a1) * washerR, zBase + 0.18);
    darkB.tri(cWash, w0, w1, PAL.cavityAO, 1.0, frame.n);

    const b0 = frame.pt(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, zBase + 0.2);
    const b1 = frame.pt(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, zBase + 0.2);
    const t0 = frame.pt(cx + Math.cos(a0) * r * 0.86, cy + Math.sin(a0) * r * 0.86, zBase + h);
    const t1 = frame.pt(cx + Math.cos(a1) * r * 0.86, cy + Math.sin(a1) * r * 0.86, zBase + h);
    const out = frame.dir(Math.cos((a0 + a1) * 0.5), Math.sin((a0 + a1) * 0.5), 0.35);
    alloyB.quad(b0, b1, t1, t0, hexMetal, 0.9 + 0.2 * Math.sin((a0 + a1) * 0.5), out);

    const s0 = frame.pt(cx + Math.cos(a0) * r * 0.42, cy + Math.sin(a0) * r * 0.42, zBase + h + 0.02);
    const s1 = frame.pt(cx + Math.cos(a1) * r * 0.42, cy + Math.sin(a1) * r * 0.42, zBase + h + 0.02);
    alloyB.quad(s0, s1, t1, t0, hexMetal, 1.16, frame.n);
    darkB.tri(frame.pt(cx, cy, zBase + h - 0.35), s0, s1, PAL.steelDark, 0.55, frame.n);
  }
}

// Heavy aviation toggle switch: hex collar + elastomer dust boot + tapered tilted bat lever.
function addToggleSwitch(alloyB, rubberB, frame, cx, cy, zBase, scale = 1.0, tiltDeg = 22) {
  const nutR = 3.8 * scale;
  const nutH = 2.0 * scale;
  addHexBolt(alloyB, rubberB, frame, cx, cy, zBase, nutR, nutH, PAL.brassBase);

  // Rubber dust boot dome (8-sided stepped cone)
  const bootSides = 8;
  const bootR0 = 2.7 * scale;
  const bootR1 = 1.6 * scale;
  const bootZ0 = zBase + nutH;
  const bootZ1 = bootZ0 + 2.6 * scale;
  for (let i = 0; i < bootSides; i++) {
    const a0 = (i / bootSides) * TAU;
    const a1 = ((i + 1) / bootSides) * TAU;
    const p0 = frame.pt(cx + Math.cos(a0) * bootR0, cy + Math.sin(a0) * bootR0, bootZ0);
    const p1 = frame.pt(cx + Math.cos(a1) * bootR0, cy + Math.sin(a1) * bootR0, bootZ0);
    const q1 = frame.pt(cx + Math.cos(a1) * bootR1, cy + Math.sin(a1) * bootR1, bootZ1);
    const q0 = frame.pt(cx + Math.cos(a0) * bootR1, cy + Math.sin(a0) * bootR1, bootZ1);
    const out = frame.dir(Math.cos((a0 + a1) * 0.5), Math.sin((a0 + a1) * 0.5), 0.5);
    rubberB.quad(p0, p1, q1, q0, PAL.rubberBase, 1.0, out);
  }

  // Tapered metallic bat lever tilted in local +Y/-Y plane
  const rad = (tiltDeg * Math.PI) / 180;
  const len = 9.5 * scale;
  const dy = Math.sin(rad) * len;
  const dz = Math.cos(rad) * len;
  const batSides = 6;
  const r0 = 1.15 * scale;
  const r1 = 1.95 * scale;
  const cTip = frame.pt(cx, cy + dy * 1.08, bootZ1 + dz * 1.08);
  for (let i = 0; i < batSides; i++) {
    const a0 = (i / batSides) * TAU;
    const a1 = ((i + 1) / batSides) * TAU;
    const b0 = frame.pt(cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0 * 0.85, bootZ1 - 0.3);
    const b1 = frame.pt(cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0 * 0.85, bootZ1 - 0.3);
    const t0 = frame.pt(cx + Math.cos(a0) * r1, cy + dy + Math.sin(a0) * r1 * 0.85, bootZ1 + dz);
    const t1 = frame.pt(cx + Math.cos(a1) * r1, cy + dy + Math.sin(a1) * r1 * 0.85, bootZ1 + dz);
    const out = frame.dir(Math.cos((a0 + a1) * 0.5), Math.sin((a0 + a1) * 0.5), 0.35);
    alloyB.quad(b0, b1, t1, t0, PAL.steelLit, 1.05, out);
    alloyB.tri(cTip, t0, t1, PAL.steelBright, 1.12, frame.n);
  }
}

// Hinged red safety breaker guard cage enclosing a toggle switch.
function addGuardedBreaker(trimB, alloyB, rubberB, frame, cx, cy, zBase, scale = 1.0) {
  addChamferModule(alloyB, frame, cx, cy, zBase, 14 * scale, 22 * scale, 1.4 * scale, 2.2 * scale, 0.5 * scale, PAL.steelDark, PAL.steelBase, PAL.steelDark);
  addToggleSwitch(alloyB, rubberB, frame, cx, cy - 1.2 * scale, zBase + 1.3 * scale, 0.92 * scale, 18);

  // Red flip-up U-hood tilted slightly open at top
  const w = 11.2 * scale;
  const h = 17.5 * scale;
  const zH = 10.5 * scale;
  const wall = 1.7 * scale;
  for (const s of [-1, 1]) {
    const xOut = cx + s * (w * 0.5);
    const xIn = cx + s * (w * 0.5 - wall);
    const p0 = frame.pt(xOut, cy - h * 0.48, zBase + 1.4 * scale);
    const p1 = frame.pt(xOut, cy + h * 0.5, zBase + 1.4 * scale);
    const p2 = frame.pt(xOut, cy + h * 0.5, zBase + zH);
    const p3 = frame.pt(xOut, cy - h * 0.18, zBase + zH * 0.88);
    const q0 = frame.pt(xIn, cy - h * 0.48, zBase + 1.4 * scale);
    const q1 = frame.pt(xIn, cy + h * 0.5, zBase + 1.4 * scale);
    const q2 = frame.pt(xIn, cy + h * 0.5, zBase + zH);
    const q3 = frame.pt(xIn, cy - h * 0.18, zBase + zH * 0.88);
    trimB.quad(p0, p1, p2, p3, PAL.redGuard, 1.0, frame.dir(s, 0, 0));
    trimB.quad(q0, q3, q2, q1, PAL.redGuardDark, 0.9, frame.dir(-s, 0, 0));
    trimB.quad(p3, p2, q2, q3, PAL.redGuardLit, 1.08, frame.n);
    trimB.quad(p0, p3, q3, q0, PAL.redGuardLit, 0.96, frame.dir(0, -0.7, 0.7));
  }
  // Top cross hood of red guard
  const tA = frame.pt(cx - w * 0.5, cy + h * 0.22, zBase + zH * 0.96);
  const tB = frame.pt(cx + w * 0.5, cy + h * 0.22, zBase + zH * 0.96);
  const tC = frame.pt(cx + w * 0.5, cy + h * 0.5, zBase + zH);
  const tD = frame.pt(cx - w * 0.5, cy + h * 0.5, zBase + zH);
  trimB.quad(tA, tB, tC, tD, PAL.redGuardLit, 1.1, frame.n);
  const bA = frame.pt(cx - w * 0.5, cy + h * 0.5, zBase + 1.4 * scale);
  const bB = frame.pt(cx + w * 0.5, cy + h * 0.5, zBase + 1.4 * scale);
  trimB.quad(bA, bB, tC, tD, PAL.redGuard, 0.88, frame.dir(0, 1, 0));
}

// Fluted 12-groove rotary avionics knob with chamfered warm-ivory pointer cap.
function addKnurledKnob(alloyB, trimB, frame, cx, cy, zBase, r = 6.2, h = 6.4, angleDeg = -35) {
  // Base dial collar
  const collarSides = 12;
  for (let i = 0; i < collarSides; i++) {
    const a0 = (i / collarSides) * TAU;
    const a1 = ((i + 1) / collarSides) * TAU;
    const rOut = r * 1.24;
    const p0 = frame.pt(cx + Math.cos(a0) * rOut, cy + Math.sin(a0) * rOut, zBase + 0.3);
    const p1 = frame.pt(cx + Math.cos(a1) * rOut, cy + Math.sin(a1) * rOut, zBase + 0.3);
    const c = frame.pt(cx, cy, zBase + 0.8);
    alloyB.tri(c, p0, p1, PAL.brassBase, 0.95, frame.n);
  }

  // Fluted drum (24 alternating ridge/valley vertices)
  const flutes = 16;
  const z0 = zBase + 0.8;
  const z1 = zBase + h * 0.82;
  const z2 = zBase + h;
  const cCap = frame.pt(cx, cy, z2);
  for (let i = 0; i < flutes; i++) {
    const a0 = (i / flutes) * TAU;
    const a1 = ((i + 1) / flutes) * TAU;
    const rad0 = i % 2 === 0 ? r : r * 0.88;
    const rad1 = (i + 1) % 2 === 0 ? r : r * 0.88;
    const b0 = frame.pt(cx + Math.cos(a0) * rad0, cy + Math.sin(a0) * rad0, z0);
    const b1 = frame.pt(cx + Math.cos(a1) * rad1, cy + Math.sin(a1) * rad1, z0);
    const m0 = frame.pt(cx + Math.cos(a0) * rad0 * 0.94, cy + Math.sin(a0) * rad0 * 0.94, z1);
    const m1 = frame.pt(cx + Math.cos(a1) * rad1 * 0.94, cy + Math.sin(a1) * rad1 * 0.94, z1);
    const t0 = frame.pt(cx + Math.cos(a0) * r * 0.72, cy + Math.sin(a0) * r * 0.72, z2);
    const t1 = frame.pt(cx + Math.cos(a1) * r * 0.72, cy + Math.sin(a1) * r * 0.72, z2);
    const out = frame.dir(Math.cos((a0 + a1) * 0.5), Math.sin((a0 + a1) * 0.5), 0.25);
    alloyB.quad(b0, b1, m1, m0, i % 2 === 0 ? PAL.steelBase : PAL.steelDark, 1.0, out);
    trimB.quad(m0, m1, t1, t0, PAL.ivoryDark, 1.02, frame.dir(Math.cos((a0 + a1) * 0.5), Math.sin((a0 + a1) * 0.5), 0.9));
    trimB.tri(cCap, t0, t1, PAL.ivoryBase, 1.04, frame.n);
  }

  // Raised pointer bar on cap
  const ang = (angleDeg * Math.PI) / 180;
  const dirX = Math.cos(ang);
  const dirY = Math.sin(ang);
  const perpX = -dirY * r * 0.13;
  const perpY = dirX * r * 0.13;
  const pA = frame.pt(cx - perpX, cy - perpY, z2 + 0.55);
  const pB = frame.pt(cx + perpX, cy + perpY, z2 + 0.55);
  const pC = frame.pt(cx + dirX * r * 0.76 + perpX, cy + dirY * r * 0.76 + perpY, z2 + 0.55);
  const pD = frame.pt(cx + dirX * r * 0.76 - perpX, cy + dirY * r * 0.76 - perpY, z2 + 0.55);
  trimB.quad(pA, pB, pC, pD, PAL.ochreStripe, 1.15, frame.n);
}

// Recessed circular analog pressure/reactor micro-gauge with brass bezel, radial ticks & glowing needle.
function addAnalogGauge(alloyB, rubberB, glassB, amberB, cyanB, frame, cx, cy, zBase, r = 13.5, needleDeg = 38) {
  const segs = 16;
  const rOuter = r * 1.16;
  const rInner = r * 0.94;
  const zRim = zBase + 2.2;
  const zDial = zBase - 1.8;
  const cDial = frame.pt(cx, cy, zDial);
  const cGlass = frame.pt(cx, cy, zBase + 0.9);

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * TAU;
    const a1 = ((i + 1) / segs) * TAU;
    const o0 = frame.pt(cx + Math.cos(a0) * rOuter, cy + Math.sin(a0) * rOuter, zBase);
    const o1 = frame.pt(cx + Math.cos(a1) * rOuter, cy + Math.sin(a1) * rOuter, zBase);
    const t0 = frame.pt(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, zRim);
    const t1 = frame.pt(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, zRim);
    const n0 = frame.pt(cx + Math.cos(a0) * rInner, cy + Math.sin(a0) * rInner, zRim);
    const n1 = frame.pt(cx + Math.cos(a1) * rInner, cy + Math.sin(a1) * rInner, zRim);
    const d0 = frame.pt(cx + Math.cos(a0) * rInner, cy + Math.sin(a0) * rInner, zDial);
    const d1 = frame.pt(cx + Math.cos(a1) * rInner, cy + Math.sin(a1) * rInner, zDial);
    const g0 = frame.pt(cx + Math.cos(a0) * rInner * 0.98, cy + Math.sin(a0) * rInner * 0.98, zBase + 0.9);
    const g1 = frame.pt(cx + Math.cos(a1) * rInner * 0.98, cy + Math.sin(a1) * rInner * 0.98, zBase + 0.9);

    const out = frame.dir(Math.cos((a0 + a1) * 0.5), Math.sin((a0 + a1) * 0.5), 0.55);
    const inn = frame.dir(-Math.cos((a0 + a1) * 0.5), -Math.sin((a0 + a1) * 0.5), 0.35);
    alloyB.quad(o0, o1, t1, t0, PAL.brassBase, 1.04, out);
    alloyB.quad(t0, t1, n1, n0, PAL.brassLit, 1.1, frame.n);
    alloyB.quad(n0, n1, d1, d0, PAL.steelDark, 0.72, inn);
    rubberB.tri(cDial, d0, d1, PAL.rubberDark, 0.85, frame.n);
    glassB.tri(cGlass, g0, g1, PAL.glassSheen, 0.85, frame.n);
  }

  // Radial scale ticks inside dial
  for (let t = 0; t < 9; t++) {
    const ang = ((-135 + t * 33.75) * Math.PI) / 180 + Math.PI * 0.5;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const px = -dy * r * 0.045;
    const py = dx * r * 0.045;
    const r0 = r * 0.64;
    const r1 = r * 0.85;
    const q0 = frame.pt(cx + dx * r0 - px, cy + dy * r0 - py, zDial + 0.28);
    const q1 = frame.pt(cx + dx * r0 + px, cy + dy * r0 + py, zDial + 0.28);
    const q2 = frame.pt(cx + dx * r1 + px, cy + dy * r1 + py, zDial + 0.28);
    const q3 = frame.pt(cx + dx * r1 - px, cy + dy * r1 - py, zDial + 0.28);
    const isRedline = t >= 7;
    (isRedline ? amberB : cyanB).quad(q0, q1, q2, q3, isRedline ? PAL.amberWarm : PAL.cyanBright, 1.0, frame.n);
  }

  // Glowing needle + brass hub pin
  const nAng = ((needleDeg + 90) * Math.PI) / 180;
  const nx = Math.cos(nAng);
  const ny = Math.sin(nAng);
  const wx = -ny * r * 0.065;
  const wy = nx * r * 0.065;
  amberB.tri(
    frame.pt(cx - nx * r * 0.14 - wx, cy - ny * r * 0.14 - wy, zDial + 0.5),
    frame.pt(cx - nx * r * 0.14 + wx, cy - ny * r * 0.14 + wy, zDial + 0.5),
    frame.pt(cx + nx * r * 0.78, cy + ny * r * 0.78, zDial + 0.5),
    PAL.amberCore,
    1.15,
    frame.n
  );
  addHexBolt(alloyB, rubberB, frame, cx, cy, zDial + 0.45, r * 0.16, 0.5, PAL.brassLit);
}

// Recessed cooling louvre grille with angled physical metal blades.
function addLouvreGrille(hullB, rubberB, alloyB, frame, cx, cy, zBase, w, h, blades = 6) {
  addRecessedPocket(hullB, rubberB, frame, cx, cy, zBase, w, h, 2.8, 2.0, PAL.hullShadow, PAL.ventSlot);
  const bladeW = w - 3.6;
  const pitch = (h - 4.0) / blades;
  for (let i = 0; i < blades; i++) {
    const by = cy - (h - 4.0) * 0.5 + (i + 0.5) * pitch;
    const p0 = frame.pt(cx - bladeW * 0.5, by - pitch * 0.34, zBase - 2.2);
    const p1 = frame.pt(cx + bladeW * 0.5, by - pitch * 0.34, zBase - 2.2);
    const p2 = frame.pt(cx + bladeW * 0.5, by + pitch * 0.24, zBase - 0.15);
    const p3 = frame.pt(cx - bladeW * 0.5, by + pitch * 0.24, zBase - 0.15);
    alloyB.quad(p0, p1, p2, p3, PAL.steelDark, 1.04, frame.dir(0, -0.45, 0.88));
  }
}

// Swept 3D tubular conduit/cable along smooth Catmull-interpolated 3D control points, plus brass clamps.
function sampleSpline3D(ctrl, stepsPerSeg = 5) {
  const pts = [];
  const n = ctrl.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(n - 1, i + 2)];
    const count = i === n - 2 ? stepsPerSeg : stepsPerSeg - 1;
    for (let s = 0; s <= count; s++) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const out = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        out[k] =
          0.5 *
          (2 * p1[k] +
            (-p0[k] + p2[k]) * t +
            (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
            (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      }
      pts.push(out);
    }
  }
  return pts;
}

function addConduitTube(bucket, ctrlPoints, radius, sides, hex, ribbed = false, clampBucket = null, clampTs = []) {
  const pts = sampleSpline3D(ctrlPoints, ribbed ? 7 : 5);
  const m = pts.length;
  const rings = [];
  let prevN = [0, 0, 1];

  for (let i = 0; i < m; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(m - 1, i + 1)];
    const tang = norm3(sub3(next, prev));
    if (i === 0) {
      prevN = Math.abs(tang[2]) < 0.85 ? [0, 0, 1] : [1, 0, 0];
    }
    const dotTN = dot3(prevN, tang);
    let nrm = norm3(sub3(prevN, scale3(tang, dotTN)));
    if (Math.hypot(nrm[0], nrm[1], nrm[2]) < 0.5) nrm = [0, 1, 0];
    prevN = nrm;
    const bin = norm3(cross3(tang, nrm));
    const r = ribbed ? radius * (i % 2 === 0 ? 1.06 : 0.86) : radius;
    const ring = [];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const dir = [nrm[0] * ca + bin[0] * sa, nrm[1] * ca + bin[1] * sa, nrm[2] * ca + bin[2] * sa];
      ring.push({
        p: add3(pts[i], scale3(dir, r)),
        dir,
      });
    }
    rings.push({ center: pts[i], tang, nrm, bin, ring, r });
  }

  for (let i = 0; i < m - 1; i++) {
    const rA = rings[i].ring;
    const rB = rings[i + 1].ring;
    const ribMult = ribbed ? (i % 2 === 0 ? 1.08 : 0.82) : 1.0;
    for (let s = 0; s < sides; s++) {
      const t = (s + 1) % sides;
      const hint = norm3(add3(rA[s].dir, rB[t].dir));
      bucket.quad(rA[s].p, rA[t].p, rB[t].p, rB[s].p, hex, ribMult, hint);
    }
  }

  if (clampBucket && clampTs.length) {
    for (const ct of clampTs) {
      const idx = Math.max(1, Math.min(m - 3, Math.round(ct * (m - 1))));
      const cA = rings[idx];
      const halfW = radius * 0.52;
      const rClamp = radius * 1.28;
      const ring0 = [];
      const ring1 = [];
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * TAU;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const radial = [
          cA.nrm[0] * ca + cA.bin[0] * sa,
          cA.nrm[1] * ca + cA.bin[1] * sa,
          cA.nrm[2] * ca + cA.bin[2] * sa,
        ];
        ring0.push({ p: add3(add3(cA.center, scale3(cA.tang, -halfW)), scale3(radial, rClamp)), radial });
        ring1.push({ p: add3(add3(cA.center, scale3(cA.tang, halfW)), scale3(radial, rClamp)), radial });
      }
      for (let s = 0; s < sides; s++) {
        const t = (s + 1) % sides;
        clampBucket.quad(ring0[s].p, ring0[t].p, ring1[t].p, ring1[s].p, PAL.brassBase, 1.08, ring0[s].radial);
      }
    }
  }
}

// Illuminated recessed jewel indicator (bevelled metal collar + glowing lozenge lens).
function addTelltaleLamp(alloyB, glowB, frame, cx, cy, zBase, w, h, glowHex, collarHex = PAL.brassDark) {
  addChamferModule(alloyB, frame, cx, cy, zBase, w + 3.0, h + 3.0, 1.5, 1.4, 0.5, collarHex, collarHex, PAL.steelDark);
  addChamferModule(glowB, frame, cx, cy, zBase + 1.25, w, h, 0.9, 0.9, 0.35, glowHex, glowHex, glowHex);
}

// -----------------------------------------------------------------------------
// ZONE 1: Center Triple-MFD Console, Tight Bezels, XPDR/LOCK/Hyperdrive & Coaming
// -----------------------------------------------------------------------------
function buildCenterConsole(B) {
  const monitors = [
    { id: 'own', x: 416, y: 625, w: 318, h: 184, lamps: 'dual' },
    { id: 'radar', x: 800, y: 627, w: 270, h: 182, lamps: 'single' },
    { id: 'target', x: 1135, y: 625, w: 304, h: 184, lamps: 'dual' },
  ];

  // 1A. Flat black monitor glass faces at EXACT depth d = 900 (z = -900)
  for (const m of monitors) {
    const pad = 2.4; // slight underlap tucked behind bezel rabbet at d = 900
    const x0 = m.x - pad;
    const x1 = m.x + m.w + pad;
    const y0 = m.y - pad;
    const y1 = m.y + m.h + pad;
    const nu = 7;
    const nv = 5;
    const gGrid = [];
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const sy = y0 + (y1 - y0) * v;
      const row = [];
      for (let i = 0; i <= nu; i++) {
        const u = i / nu;
        const sx = x0 + (x1 - x0) * u;
        const diag = Math.max(0, 1 - Math.hypot(u - 0.24, v - 0.22) * 1.45);
        const vig = Math.min(u, 1 - u, v, 1 - v);
        const sheen = 0.65 + 0.55 * diag + 0.25 * Math.min(1, vig * 4);
        row.push(B.glass.vert(P(sx, sy, 900), [0, 0, 1], linearRGB(PAL.glassMid, sheen)));
      }
      gGrid.push(row);
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const i00 = gGrid[j][i];
        const i10 = gGrid[j][i + 1];
        const i11 = gGrid[j + 1][i + 1];
        const i01 = gGrid[j + 1][i];
        B.glass.idx.push(i00, i01, i11, i00, i11, i10);
      }
    }

    // 1B. Tight sculpted Warm-Ivory Enamel Bezel Ring (strictly clear of aperture & XPDR/LOCK)
    // Top outset is 10.0px so own/target top sits at y=615.0, cleanly below XPDR/LOCK bottom y=614.0!
    const xL = m.x;
    const xR = m.x + m.w;
    const yT = m.y;
    const yB = m.y + m.h;

    const rGlass = octRect2D(xL - 0.4, yT - 0.4, xR + 0.4, yB + 0.4, 0.7).map(([x, y]) => P(x, y, 900.0));
    const rCrestIn = octRect2D(xL - 3.6, yT - 3.4, xR + 3.6, yB + 3.4, 4.2).map(([x, y]) => P(x, y, 890.5));
    const rCrestOut = octRect2D(xL - 10.2, yT - 8.8, xR + 10.2, yB + 9.2, 9.5).map(([x, y]) => P(x, y, 890.2));
    const rSeat = octRect2D(xL - 11.6, yT - 10.0, xR + 11.6, yB + 10.6, 11.0).map(([x, y]) => P(x, y, 896.5));

    // Inner 45° chamfered rabbet sloping down to exact d=900 glass face
    loftClosedLoops(B.trim, rGlass, rCrestIn, PAL.ivoryDark, 1.0, 'inward', (segIdx) =>
      segIdx === 4 ? 1.24 : segIdx === 0 ? 0.68 : segIdx === 2 ? 0.85 : 1.08
    );
    // Flat warm-ivory front bezel face
    loftClosedLoops(B.trim, rCrestIn, rCrestOut, PAL.ivoryBase, 1.0, 'front', (segIdx) =>
      segIdx === 0 ? 1.08 : segIdx === 4 ? 0.92 : 1.0
    );
    // Outer chamfered step seating into the naval-slate chassis
    loftClosedLoops(B.trim, rCrestOut, rSeat, PAL.ivoryShadow, 0.95, 'outward', (segIdx) =>
      segIdx === 0 ? 1.18 : segIdx === 4 ? 0.72 : 0.94
    );

    // 4 Corner brass/steel clamp bosses + recessed hex screws on the ivory bezel corners
    const cornerOffsets = [
      [xL - 6.8, yT - 5.8],
      [xR + 6.8, yT - 5.8],
      [xR + 6.8, yB + 6.0],
      [xL - 6.8, yB + 6.0],
    ];
    for (const [bx, by] of cornerOffsets) {
      const fCorner = makeFrame(P(bx, by, 890.1), [1, 0, 0], [0, 1, 0], [0, 0, 1]);
      addHexBolt(B.alloy, B.rubber, fCorner, 0, 0, 0, 1.65, 1.15, PAL.brassLit);
    }

    // Recessed naval-slate surround collar around each ivory bezel (d=896.5 -> 901.5)
    const rCollarIn = octRect2D(xL - 11.6, yT - 10.0, xR + 11.6, yB + 10.6, 11.0).map(([x, y]) => P(x, y, 896.5));
    const rCollarMid = octRect2D(xL - 19.5, yT - 10.8, xR + 19.5, yB + 18.5, 14.5).map(([x, y]) => P(x, y, 896.2));
    const rCollarOut = octRect2D(xL - 22.0, yT - 11.2, xR + 22.0, yB + 21.0, 16.0).map(([x, y]) => P(x, y, 901.5));
    loftClosedLoops(B.hull, rCollarIn, rCollarMid, PAL.hullRaised, 1.0, 'front', (segIdx) =>
      segIdx === 0 ? 1.08 : segIdx === 4 ? 0.9 : 0.98
    );
    loftClosedLoops(B.hull, rCollarMid, rCollarOut, PAL.hullEdge, 0.95, 'outward', (segIdx) =>
      segIdx === 0 ? 1.15 : segIdx === 4 ? 0.74 : 0.92
    );

    // Lower bezel status telltale lamps centered beneath each monitor
    const midX = m.x + m.w * 0.5;
    const fLamp = makeFrame(P(midX, yB + 15.2, 896.1), [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    if (m.lamps === 'dual') {
      addTelltaleLamp(B.alloy, B.amberGlow, fLamp, -11, 0, 0, 12, 3.6, PAL.amberWarm);
      addTelltaleLamp(B.alloy, B.cyanGlow, fLamp, 11, 0, 0, 12, 3.6, PAL.cyanBright);
    } else {
      addTelltaleLamp(B.alloy, B.amberGlow, fLamp, 0, 0, 0, 18, 4.0, PAL.amberCore);
    }
  }

  // 1C. Main Unified Center Console Backing Chassis Fascia (d = 901.5 .. 928)
  // Spans x = 384 .. 1467, y = 584 .. 846 with octagonal upper shoulders and lower knee-well apron.
  const fasciaFront = [
    P(408, 584, 901.5),
    P(1443, 584, 901.5),
    P(1467, 608, 901.5),
    P(1467, 844, 901.5),
    P(384, 844, 901.5),
    P(384, 608, 901.5),
  ];
  const fasciaRear = [
    P(404, 580, 926),
    P(1447, 580, 926),
    P(1473, 606, 926),
    P(1473, 852, 926),
    P(378, 852, 926),
    P(378, 606, 926),
  ];
  // Subdivided upper bridge band (y = 584 .. 626) & lower plinth band (y = 810 .. 845) + side pillars
  B.hull.panelGrid(P(408, 584, 901.5), P(1443, 584, 901.5), P(1467, 626, 901.5), P(384, 626, 901.5), 14, 2, PAL.hullBase, 1.0, [0, 0, 1], 0.12, 0.025);
  B.hull.panelGrid(P(384, 809, 901.5), P(1467, 809, 901.5), P(1467, 844, 901.5), P(384, 844, 901.5), 14, 2, PAL.hullPanelB, 0.96, [0, 0, 1], 0.14, 0.025);
  // Left, Right, and two Inter-Monitor vertical chassis columns (y = 625 .. 810)
  for (const [xa, xb] of [
    [384, 417],
    [733, 801],
    [1069, 1136],
    [1438, 1467],
  ]) {
    B.hull.panelGrid(P(xa, 624, 901.5), P(xb, 624, 901.5), P(xb, 811, 901.5), P(xa, 811, 901.5), 2, 5, PAL.hullBase, 0.95, [0, 0, 1], 0.18, 0.02);
  }
  // Outer bevelled perimeter rim of the center console block
  for (let i = 0; i < fasciaFront.length; i++) {
    const j = (i + 1) % fasciaFront.length;
    const isTop = i === 0 || i === 1 || i === 5;
    B.hull.quad(
      fasciaFront[i],
      fasciaFront[j],
      fasciaRear[j],
      fasciaRear[i],
      isTop ? PAL.hullEdge : PAL.hullShadow,
      isTop ? 1.08 : 0.85,
      isTop ? [0, 0.8, 0.5] : [0, -0.5, 0.5]
    );
  }

  // Deep lower knee-well bulkhead apron (y = 844 .. 975, receding to d = 955) for G-motion downward safety
  B.hull.panelGrid(
    P(360, 844, 916),
    P(1491, 844, 916),
    P(1510, 975, 960),
    P(341, 975, 960),
    12,
    3,
    PAL.hullDeep,
    0.85,
    [0, 0.25, 0.95],
    0.2,
    0.02
  );

  // 1D. Inter-Monitor Vertical Cooling Spines (x = 767.0 and x = 1102.5)
  for (const spineX of [767.0, 1102.5]) {
    const fSpine = makeFrame(P(spineX, 718, 901.3), [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    addLouvreGrille(B.hull, B.rubber, B.alloy, fSpine, 0, 0, 0, 18, 126, 11);
    addHexBolt(B.alloy, B.rubber, fSpine, 0, -73, 0, 2.4, 1.5, PAL.brassBase);
    addHexBolt(B.alloy, B.rubber, fSpine, 0, 73, 0, 2.4, 1.5, PAL.brassBase);
  }

  // 1E. Dedicated Recessed Overlay Seats for XPDR (x664 y590 w92 h24) and LOCK (x1114 y590 w92 h24)
  // Floors sit behind d=900 (at d=901.4) and thin 2.2px trim lips sit OUTSIDE the 92x24 overlay boxes!
  for (const [ox, oy, ow, oh] of [
    [664, 590, 92, 24],
    [1114, 590, 92, 24],
  ]) {
    const rFloor = octRect2D(ox - 0.6, oy - 0.6, ox + ow + 0.6, oy + oh + 0.6, 1.5).map(([x, y]) => P(x, y, 901.4));
    const rLipIn = octRect2D(ox - 1.2, oy - 1.0, ox + ow + 1.2, oy + oh + 1.0, 2.0).map(([x, y]) => P(x, y, 898.2));
    const rLipOut = octRect2D(ox - 3.6, oy - 2.8, ox + ow + 3.6, oy + oh + 2.8, 3.6).map(([x, y]) => P(x, y, 901.3));
    loftClosedLoops(B.alloy, rFloor, rLipIn, PAL.steelDark, 0.9, 'inward');
    loftClosedLoops(B.alloy, rLipIn, rLipOut, PAL.brassDark, 1.04, 'outward');
    const cPocket = P(ox + ow * 0.5, oy + oh * 0.5, 901.4);
    for (let i = 0; i < rFloor.length; i++) {
      B.rubber.tri(cPocket, rFloor[i], rFloor[(i + 1) % rFloor.length], PAL.rubberDark, 0.9, [0, 0, 1]);
    }
  }

  // Upper bridge mechanical detailing outside XPDR and LOCK (y = 591 .. 611)
  // Left monitor upper brow plaque (x = 432 .. 642, y = 601)
  const fLeftBrow = makeFrame(P(537, 600.5, 901.2), [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  addRecessedPocket(B.hull, B.hull, fLeftBrow, -18, 0, 0, 152, 13, 2.2, 2.5, PAL.hullShadow, PAL.hullDeep);
  // Brass Hestia builder's nameplate + 3 status micro-pips
  addChamferModule(B.alloy, fLeftBrow, -54, 0, -1.5, 62, 8.5, 1.8, 1.5, 0.5, PAL.brassBase, PAL.brassLit, PAL.brassDark);
  for (let k = 0; k < 4; k++) {
    addChamferModule(B.rubber, fLeftBrow, -72 + k * 12, 0, 0.35, 8, 2.4, 0.4, 0.3, 0.1, PAL.rubberDark, PAL.rubberDark, PAL.rubberDark);
  }
  addTelltaleLamp(B.alloy, B.cyanGlow, fLeftBrow, 72, 0, 0, 9, 3.4, PAL.emeraldPip);
  addHexBolt(B.alloy, B.rubber, fLeftBrow, -104, 0, 0, 2.0, 1.3, PAL.steelBase);

  // Center radar upper brow ribs (x = 805 .. 1065, y = 599)
  const fMidBrow = makeFrame(P(935, 600, 901.2), [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  addRecessedPocket(B.hull, B.hull, fMidBrow, 0, 0, 0, 214, 15, 2.4, 3.0, PAL.hullShadow, PAL.hullDeep);
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    addChamferModule(B.hull, fMidBrow, k * 27, 0, -1.6, 16, 9, 1.8, 1.5, 0.6, PAL.hullRaised, PAL.hullEdge, PAL.hullShadow);
  }
  addTelltaleLamp(B.alloy, B.amberGlow, fMidBrow, 0, 0, -1.2, 16, 3.8, PAL.amberWarm);
  addHexBolt(B.alloy, B.rubber, fMidBrow, -122, 0, 0, 2.2, 1.4, PAL.brassBase);
  addHexBolt(B.alloy, B.rubber, fMidBrow, 122, 0, 0, 2.2, 1.4, PAL.brassBase);

  // Right monitor upper brow sensor cooling slots (x = 1224 .. 1422, y = 600.5)
  const fRightBrow = makeFrame(P(1324, 600.5, 901.2), [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  addLouvreGrille(B.hull, B.rubber, B.alloy, fRightBrow, 18, 0, 0, 138, 13, 3);
  addTelltaleLamp(B.alloy, B.amberGlow, fRightBrow, -72, 0, 0, 9, 3.4, PAL.amberWarm);
  addHexBolt(B.alloy, B.rubber, fRightBrow, 102, 0, 0, 2.0, 1.3, PAL.steelBase);

  // 1F. Sculpted Low-Profile Hyperdrive Cowling Hood (centred x=935, clear pocket y=549..584.5, x=831..1039)
  // Top ridge sits at y=543.5 — 13.5px below y=530 clear nose sightline box!
  const hx = 935;
  const hPocketFloor = octRect2D(hx - 104, 549.2, hx + 104, 584.2, 3.0).map(([x, y]) => P(x, y, 901.5));
  const hPocketRim = octRect2D(hx - 106.5, 547.2, hx + 106.5, 584.5, 4.2).map(([x, y]) => P(x, y, 898.5));
  const hCowlFront = [
    P(hx - 114, 543.8, 900.5),
    P(hx + 114, 543.8, 900.5),
    P(hx + 158, 566, 901.2),
    P(hx + 168, 584.5, 901.5),
    P(hx - 168, 584.5, 901.5),
    P(hx - 158, 566, 901.2),
  ];
  const hCowlAft = [
    P(hx - 106, 545.5, 958),
    P(hx + 106, 545.5, 958),
    P(hx + 150, 564, 962),
    P(hx + 164, 582, 965),
    P(hx - 164, 582, 965),
    P(hx - 150, 564, 962),
  ];

  const cHyper = P(hx, 567, 901.5);
  for (let i = 0; i < hPocketFloor.length; i++) {
    B.rubber.tri(cHyper, hPocketFloor[i], hPocketFloor[(i + 1) % hPocketFloor.length], PAL.rubberDark, 0.92, [0, 0, 1]);
  }
  loftClosedLoops(B.trim, hPocketFloor, hPocketRim, PAL.ivoryDark, 0.95, 'inward');

  // Swept shoulders flanking the hyperdrive pocket (left: x=767..828, right: x=1042..1103)
  B.hull.quad(P(hx - 168, 584.5, 901.5), P(hx - 106.5, 584.5, 898.5), P(hx - 106.5, 547.2, 898.5), P(hx - 114, 543.8, 900.5), PAL.hullRaised, 1.04, [-0.2, 0.1, 0.95]);
  B.hull.quad(P(hx - 168, 584.5, 901.5), P(hx - 114, 543.8, 900.5), P(hx - 158, 566, 901.2), P(hx - 168, 584.5, 901.5), PAL.hullMid, 1.0, [-0.3, 0.2, 0.9]);
  B.hull.quad(P(hx + 106.5, 584.5, 898.5), P(hx + 168, 584.5, 901.5), P(hx + 114, 543.8, 900.5), P(hx + 106.5, 547.2, 898.5), PAL.hullRaised, 1.04, [0.2, 0.1, 0.95]);
  B.hull.quad(P(hx + 114, 543.8, 900.5), P(hx + 168, 584.5, 901.5), P(hx + 168, 584.5, 901.5), P(hx + 158, 566, 901.2), PAL.hullMid, 1.0, [0.3, 0.2, 0.9]);
  // Slim top brow above hyperdrive pocket (y = 543.8 .. 547.2)
  B.trim.quad(P(hx - 114, 543.8, 900.5), P(hx + 114, 543.8, 900.5), P(hx + 106.5, 547.2, 898.5), P(hx - 106.5, 547.2, 898.5), PAL.ivoryBase, 1.05, [0, 0.35, 0.92]);

  // Sloped roof & cheek plates of Hyperdrive Cowl extending forward to windshield base (d=900.5 -> 962)
  for (const idx of [0, 1, 2, 4, 5]) {
    if (idx === 3) continue;
    const j = (idx + 1) % hCowlFront.length;
    const isRoof = idx === 0;
    B.hull.panelGrid(
      hCowlFront[idx],
      hCowlFront[j],
      hCowlAft[j],
      hCowlAft[idx],
      isRoof ? 6 : 3,
      2,
      isRoof ? PAL.hullMid : PAL.hullRaised,
      isRoof ? 1.06 : 0.98,
      [0, 0.85, 0.3],
      0.14,
      0.02
    );
  }

  // Twin Jump-Flux Cheek Vents + Amber Charge Pips flanking Hyperdrive Cowl
  for (const s of [-1, 1]) {
    const cheekX = hx + s * 133;
    const fCheek = makeFrame(P(cheekX, 569, 900.6), [1, 0, 0], [0, 0.88, -0.45], [-s * 0.18, 0.25, 0.94]);
    addLouvreGrille(B.hull, B.rubber, B.alloy, fCheek, 0, 0, 0, 32, 16, 4);
    addTelltaleLamp(B.alloy, B.amberGlow, fCheek, -s * 11, -11.5, 0.2, 8.5, 3.0, PAL.amberWarm);
  }

  // 1G. Forward Anti-Glare Coaming Deck & Segmented Elastomer Brow (d = 918 .. 995, y = 564 .. 586)
  // Stays strictly y >= 562 (32px below y=530 sightline!)
  for (const [xIn, xOut, s] of [
    [hx - 160, 446, -1],
    [hx + 160, 1405, 1],
  ]) {
    const a0 = P(xIn, 583, 916);
    const a1 = P(xOut, 583, 916);
    const b1 = P(xOut + s * 16, 564, 988);
    const b0 = P(xIn, 564, 988);
    B.hull.panelGrid(a0, a1, b1, b0, 6, 2, PAL.hullPanelB, 0.94, [0, 0.92, 0.28], 0.16, 0.02);

    // Molded dark-charcoal anti-glare ribbed brow cushions + defroster vent slot on forward coaming
    for (let k = 0; k < 4; k++) {
      const t0 = 0.08 + k * 0.22;
      const t1 = t0 + 0.18;
      const cxPad = xIn + (xOut - xIn) * ((t0 + t1) * 0.5);
      const padW = Math.abs(xOut - xIn) * 0.17;
      const fPad = makeFrame(
        P(cxPad, 574, 948),
        [1, 0, 0],
        [0, 0.26, -0.96],
        [0, 0.96, 0.26]
      );
      addChamferModule(B.rubber, fPad, 0, 0, 0, padW, 28, 3.8, 4.0, 1.4, PAL.rubberBase, PAL.rubberRib, PAL.rubberDark);
    }
    // Windshield defroster vent plate
    const defX = (xIn + xOut) * 0.5;
    const fDef = makeFrame(P(defX, 567, 974), [1, 0, 0], [0, 0.26, -0.96], [0, 0.96, 0.26]);
    addLouvreGrille(B.alloy, B.rubber, B.alloy, fDef, 0, 0, 0, 64, 14, 4);
  }

  // 1H. Outboard Lower Plinth Shoulders (signature Wayfarer amber plinth lamps!) & Braided Cable Raceways
  for (const s of [-1, 1]) {
    const xInner = s < 0 ? 384 : 1467;
    const xOuter = s < 0 ? 304 : 1547;
    const xMid = (xInner + xOuter) * 0.5;

    // Bevelled armored plinth foot at y = 804 .. 854 (matching wayfarer-paint-atlas-v2 lower plinth shoulders!)
    const fPlinth = makeFrame(P(xMid, 828, 900.5), [1, 0, 0], [0, 1, 0], [0, 0.2, 0.98]);
    addChamferModule(B.hull, fPlinth, 0, 0, 0, 78, 42, 7.5, 9.0, 3.2, PAL.hullRaised, PAL.hullEdge, PAL.hullShadow);
    addTelltaleLamp(B.alloy, B.amberGlow, fPlinth, -s * 4, -2, 7.6, 22, 5.2, PAL.amberCore, PAL.brassBase);
    addHexBolt(B.alloy, B.rubber, fPlinth, s * 24, -10, 7.6, 2.2, 1.4, PAL.steelBase);
    addHexBolt(B.alloy, B.rubber, fPlinth, -s * 26, -10, 7.6, 2.2, 1.4, PAL.steelBase);

    // Recessed vertical cable raceway pocket along outer monitor flank (y = 616 .. 806)
    const raceX = s < 0 ? 366 : 1485;
    const fRace = makeFrame(P(raceX, 712, 908), [1, 0, 0], [0, 1, 0], [-s * 0.25, 0, 0.96]);
    addRecessedPocket(B.hull, B.rubber, fRace, 0, 0, 0, 34, 184, 9.0, 5.0, PAL.hullDeep, PAL.rubberDark);

    // 3 Curved 3D braided/corrugated conduits inside the raceway cinched by twin brass clamps
    addConduitTube(
      B.rubber,
      [
        P(raceX - s * 5, 622, 916),
        P(raceX - s * 6, 672, 906),
        P(raceX - s * 5, 742, 905),
        P(raceX - s * 3, 804, 912),
      ],
      4.4,
      8,
      PAL.loomCrimson,
      false,
      B.alloy,
      [0.28, 0.72]
    );
    addConduitTube(
      B.rubber,
      [
        P(raceX + s * 5, 624, 916),
        P(raceX + s * 5, 680, 907),
        P(raceX + s * 6, 748, 906),
        P(raceX + s * 6, 804, 913),
      ],
      4.0,
      8,
      PAL.loomSlate,
      true,
      B.alloy,
      [0.28, 0.72]
    );
  }
}

// -----------------------------------------------------------------------------
// ZONE 2: Left & Right Canted Wing Control Banks (strictly depth >= 705 >= 690!)
// -----------------------------------------------------------------------------
function buildWingConsoles(B) {
  // Both wing structures share structural hull framing (d = 908 inboard -> d = 716 far outboard),
  // well behind the pilot's 3D hands, stick (x=245, y=745, d=545) and throttle (x=1610, y=745, d=545).
  for (const s of [-1, 1]) {
    const sx = (dx) => (s < 0 ? dx : 1851 - dx);

    // Key 3D structural vertices for this wing console:
    // Top coaming ridge (leaves open panoramic side window above y=600..654!)
    const sillInAft = P(sx(352), 602, 912);
    const sillMidAft = P(sx(150), 622, 812);
    const sillOutAft = P(sx(-210), 656, 714);

    const sillInFore = P(sx(384), 598, 936);
    const sillMidFore = P(sx(150), 614, 838);
    const sillOutFore = P(sx(-210), 646, 736);

    // Canted upper control deck (y = 602..718, tilted ~34° toward pilot eyes for crisp visibility!)
    const deckInBot = P(sx(344), 716, 898);
    const deckMidBot = P(sx(148), 728, 796);
    const deckOutBot = P(sx(-210), 754, 708);

    // Lower vertical/recessed service bay skirt behind stick/hand & throttle/hand (y = 716..970, d = 712..912)
    const skirtInBot = P(sx(336), 970, 918);
    const skirtMidBot = P(sx(145), 970, 808);
    const skirtOutBot = P(sx(-210), 970, 716);

    // Inner cabinet return wall closing the wing deck into the center monitor well (x = 344..384)
    const retTopIn = P(sx(384), 608, 916);
    const retBotIn = P(sx(364), 970, 932);

    const wingNormal = norm3([-s * 0.36, 0.42, 0.83]);
    const skirtNormal = norm3([-s * 0.38, 0.08, 0.92]);
    const retNormal = norm3([-s * 0.86, 0.12, 0.48]);

    // 2A. Coaming Window Sill Top & Molded Anti-Glare Sill Cushion Segments
    B.hull.panelGrid(sillInFore, sillMidFore, sillMidAft, sillInAft, 5, 2, PAL.hullRaised, 1.05, [0, 0.9, 0.4], 0.12, 0.02);
    B.hull.panelGrid(sillMidFore, sillOutFore, sillOutAft, sillMidAft, 6, 2, PAL.hullRaised, 1.02, [0, 0.9, 0.4], 0.12, 0.02);

    // Segmented charcoal elastomer coaming bumper blocks along the peripheral window sill
    for (let k = 0; k < 7; k++) {
      const t = 0.07 + k * 0.135;
      const px = sx(342 - t * 480);
      const py = 601 + t * 46;
      const pd = 918 - t * 176;
      const uVec = norm3(sub3(sillOutAft, sillInAft));
      const fBumper = makeFrame([((px - CX) * pd) / FOCAL, ((CY - py) * pd) / FOCAL, -pd], uVec, [0, 0.25, -0.96], [0, 0.94, 0.34]);
      addChamferModule(B.rubber, fBumper, 0, 0, 0, 44, 15, 4.6, 3.5, 1.6, PAL.rubberBase, PAL.rubberRib, PAL.rubberDark);
    }

    // 2B. Canted Upper Control Deck (2 span bays for smooth 3D curvature)
    B.hull.panelGrid(sillInAft, sillMidAft, deckMidBot, deckInBot, 6, 4, PAL.hullPanelA, 1.0, wingNormal, 0.16, 0.025);
    B.hull.panelGrid(sillMidAft, sillOutAft, deckOutBot, deckMidBot, 6, 4, PAL.hullBase, 0.98, wingNormal, 0.16, 0.025);

    // Chamfered longitudinal deck knuckle ridge between upper control deck and lower service skirt
    const ridgeIn = P(sx(344), 723, 895);
    const ridgeMid = P(sx(148), 735, 793);
    const ridgeOut = P(sx(-210), 761, 706);
    B.hull.quad(deckInBot, deckMidBot, ridgeMid, ridgeIn, PAL.hullEdge, 1.12, [0, 0.5, 0.86]);
    B.hull.quad(deckMidBot, deckOutBot, ridgeOut, ridgeMid, PAL.hullEdge, 1.08, [0, 0.5, 0.86]);

    // 2C. Lower Calm Naval-Slate Service Bay Skirt (behind pilot hands/forearms at d >= 706)
    B.hull.panelGrid(ridgeIn, ridgeMid, skirtMidBot, skirtInBot, 5, 5, PAL.hullShadow, 0.9, skirtNormal, 0.18, 0.02);
    B.hull.panelGrid(ridgeMid, ridgeOut, skirtOutBot, skirtMidBot, 5, 5, PAL.hullDeep, 0.88, skirtNormal, 0.18, 0.02);

    // Inner vertical cabinet return wall (closing gap into center monitor console)
    B.hull.panelGrid(sillInAft, retTopIn, retBotIn, skirtInBot, 2, 7, PAL.hullDeep, 0.86, retNormal, 0.18, 0.02);

    // Lower bolted maintenance hatch + latch hinges on lower skirt (visible alongside/around sleeves)
    const hatchCenter = lerp3(lerp3(ridgeIn, ridgeMid, 0.52), lerp3(skirtInBot, skirtMidBot, 0.42), 0.5);
    const hatchU = norm3(sub3(ridgeMid, ridgeIn));
    const hatchV = norm3(sub3(ridgeIn, skirtInBot));
    const fHatch = makeFrame(hatchCenter, s < 0 ? scale3(hatchU, -1) : hatchU, hatchV, skirtNormal);
    addRecessedPocket(B.hull, B.hull, fHatch, 0, 0, 0, 128, 108, 3.2, 7.0, PAL.hullDeep, PAL.hullPanelB);
    addChamferModule(B.hull, fHatch, 0, 0, -2.6, 118, 98, 2.8, 5.5, 1.1, PAL.hullShadow, PAL.hullMid, PAL.hullDeep);
    for (const hxOff of [-48, 48]) {
      for (const hyOff of [-38, 38]) {
        addHexBolt(B.alloy, B.rubber, fHatch, hxOff, hyOff, 0.3, 2.2, 1.3, PAL.steelBase);
      }
      // Hinged latch barrels along top of inspection hatch
      addChamferModule(B.alloy, fHatch, hxOff * 0.55, 47, 0.3, 18, 5.5, 3.0, 1.5, 1.0, PAL.steelBase, PAL.steelLit, PAL.steelDark);
    }

    // Inner-wing recessed ventilation grille near monitor console junction (x ~ 326 / 1525, y ~ 768)
    const ventPos = lerp3(lerp3(ridgeIn, ridgeMid, 0.18), lerp3(skirtInBot, skirtMidBot, 0.18), 0.24);
    const fSideVent = makeFrame(ventPos, s < 0 ? scale3(hatchU, -1) : hatchU, hatchV, skirtNormal);
    addLouvreGrille(B.hull, B.rubber, B.alloy, fSideVent, 0, 0, 0, 44, 58, 6);

    // 2D. ASYMMETRIC UPPER-WING AVIONICS & SWITCH BANKS (Prime unobstructed visibility y = 614..715!)
    if (s < 0) {
      // ==================== LEFT WING: Salvage Scoop, Emergency Breaker & Flight Trim ====================
      // Inboard Module (x ~ 215..336, y ~ 614..706): Recessed Analog Cabin/Fuel Gauge + 4-Slot Salvage Matrix
      const inCenter = lerp3(lerp3(sillInAft, sillMidAft, 0.42), lerp3(deckInBot, deckMidBot, 0.42), 0.52);
      const uIn = norm3(sub3(sillInAft, sillMidAft));
      const vIn = norm3(sub3(sillInAft, deckInBot));
      const fLeftIn = makeFrame(inCenter, uIn, vIn, wingNormal);

      addChamferModule(B.hull, fLeftIn, 0, 0, 0, 118, 76, 4.2, 7.0, 1.8, PAL.hullPanelB, PAL.hullEdge, PAL.hullShadow);
      addRecessedPocket(B.trim, B.hull, fLeftIn, 0, 0, 4.2, 106, 64, 2.2, 5.0, PAL.ivoryDark, PAL.hullDeep);

      // Circular recessed analog fuel/pressure gauge on inboard right
      addAnalogGauge(B.alloy, B.rubber, B.glass, B.amberGlow, B.cyanGlow, fLeftIn, 25, 2, 2.2, 17.5, 42);

      // Hestia 4-Bay Salvage Hold Clamp Matrix (2x2 glowing status tiles + brass frame)
      addChamferModule(B.alloy, fLeftIn, -26, 4, 2.1, 44, 38, 1.6, 3.0, 0.6, PAL.brassDark, PAL.brassBase, PAL.steelDark);
      const tileStates = [
        [-35, 13, B.amberGlow, PAL.amberCore],
        [-17, 13, B.amberGlow, PAL.amberWarm],
        [-35, -5, B.cyanGlow, PAL.emeraldPip],
        [-17, -5, B.cyanGlow, PAL.cyanBright],
      ];
      for (const [tx, ty, gBucket, gHex] of tileStates) {
        addChamferModule(gBucket, fLeftIn, tx, ty, 3.7, 13.5, 12.5, 1.5, 1.6, 0.5, gHex, gHex, gHex);
      }
      // Ochre hazard caution bar beneath salvage matrix
      for (let hIdx = 0; hIdx < 5; hIdx++) {
        addChamferModule(
          B.trim,
          fLeftIn,
          -42 + hIdx * 8,
          -22,
          2.2,
          5.5,
          4.2,
          0.9,
          0.6,
          0.3,
          hIdx % 2 === 0 ? PAL.ochreStripe : PAL.rubberDark,
          PAL.ochreDark,
          PAL.rubberDark
        );
      }
      for (const [bx, by] of [
        [-52, 31],
        [52, 31],
        [52, -31],
        [-52, -31],
      ]) {
        addHexBolt(B.alloy, B.rubber, fLeftIn, bx, by, 4.2, 2.0, 1.2, PAL.steelLit);
      }

      // Outboard Module (x ~ 20..185, y ~ 628..722): Red Guarded Breaker + 3-Gang Heavy Aviation Toggles + LEDs
      const outCenter = lerp3(lerp3(sillMidAft, sillOutAft, 0.28), lerp3(deckMidBot, deckOutBot, 0.28), 0.52);
      const uOut = norm3(sub3(sillMidAft, sillOutAft));
      const vOut = norm3(sub3(sillMidAft, deckMidBot));
      const fLeftOut = makeFrame(outCenter, uOut, vOut, wingNormal);

      addChamferModule(B.hull, fLeftOut, 0, 0, 0, 132, 74, 4.5, 7.5, 1.8, PAL.hullPanelB, PAL.hullEdge, PAL.hullShadow);
      addRecessedPocket(B.trim, B.hull, fLeftOut, 0, 0, 4.5, 118, 60, 2.2, 5.0, PAL.ivoryBase, PAL.hullDeep);

      // Hinged Red Safety Breaker on outboard left
      addGuardedBreaker(B.trim, B.alloy, B.rubber, fLeftOut, -38, -2, 2.4, 1.15);

      // 3-Gang Heavy Aviation Toggle Switches + dual LED status pips above each
      const toggleAngles = [24, 24, -18];
      for (let t = 0; t < 3; t++) {
        const tx = -4 + t * 23;
        addToggleSwitch(B.alloy, B.rubber, fLeftOut, tx, -7, 2.4, 1.08, toggleAngles[t]);
        addTelltaleLamp(
          B.alloy,
          t === 2 ? B.amberGlow : B.cyanGlow,
          fLeftOut,
          tx,
          17,
          2.4,
          9.5,
          3.8,
          t === 2 ? PAL.amberWarm : PAL.cyanBright
        );
      }
      for (const [bx, by] of [
        [-58, 30],
        [58, 30],
        [58, -30],
        [-58, -30],
      ]) {
        addHexBolt(B.alloy, B.rubber, fLeftOut, bx, by, 4.5, 2.0, 1.2, PAL.brassBase);
      }
    } else {
      // ==================== RIGHT WING: Reactor Bus Heat-Sink, Bar-Graph & Rotary Comms Tuners ====================
      // Inboard Module (x ~ 1515..1636, y ~ 614..706): Finned Extruded Heat-Sink + Reactor Output Bar-Graph + Insurance Key
      const inCenter = lerp3(lerp3(sillInAft, sillMidAft, 0.42), lerp3(deckInBot, deckMidBot, 0.42), 0.52);
      const uIn = norm3(sub3(sillMidAft, sillInAft));
      const vIn = norm3(sub3(sillInAft, deckInBot));
      const fRightIn = makeFrame(inCenter, uIn, vIn, wingNormal);

      addChamferModule(B.hull, fRightIn, 0, 0, 0, 118, 76, 4.2, 7.0, 1.8, PAL.hullPanelB, PAL.hullEdge, PAL.hullShadow);
      addRecessedPocket(B.trim, B.hull, fRightIn, 0, 0, 4.2, 106, 64, 2.2, 5.0, PAL.ivoryDark, PAL.hullDeep);

      // Extruded 6-Fin Reactor Bus Heat-Sink + Brass Copper Busbars
      addChamferModule(B.alloy, fRightIn, -22, 6, 2.2, 52, 38, 2.2, 2.5, 0.8, PAL.steelDark, PAL.steelBase, PAL.steelDark);
      for (let f = 0; f < 6; f++) {
        addChamferModule(B.alloy, fRightIn, -41 + f * 7.6, 6, 4.4, 3.4, 34, 6.2, 0.6, 0.6, PAL.steelLit, PAL.steelBright, PAL.steelDark);
      }
      // Brass end-collector busbar
      addChamferModule(B.alloy, fRightIn, -22, -18, 2.2, 50, 6.5, 3.2, 1.2, 0.8, PAL.brassBase, PAL.brassLit, PAL.brassDark);

      // Segmented 5-bar Reactor Output Telemetry Light-Stack
      for (let bIdx = 0; bIdx < 5; bIdx++) {
        const isPeak = bIdx >= 3;
        addTelltaleLamp(
          B.alloy,
          isPeak ? B.amberGlow : B.cyanGlow,
          fRightIn,
          28,
          -18 + bIdx * 9.5,
          2.3,
          22,
          4.4,
          bIdx === 4 ? PAL.amberCore : isPeak ? PAL.amberWarm : PAL.cyanBright
        );
      }
      for (const [bx, by] of [
        [-52, 31],
        [52, 31],
        [52, -31],
        [-52, -31],
      ]) {
        addHexBolt(B.alloy, B.rubber, fRightIn, bx, by, 4.2, 2.0, 1.2, PAL.steelLit);
      }

      // Outboard Module (x ~ 1665..1831, y ~ 628..722): Trio of Fluted Rotary Tuners + Bus Tie Toggles
      const outCenter = lerp3(lerp3(sillMidAft, sillOutAft, 0.28), lerp3(deckMidBot, deckOutBot, 0.28), 0.52);
      const uOut = norm3(sub3(sillOutAft, sillMidAft));
      const vOut = norm3(sub3(sillMidAft, deckMidBot));
      const fRightOut = makeFrame(outCenter, uOut, vOut, wingNormal);

      addChamferModule(B.hull, fRightOut, 0, 0, 0, 134, 74, 4.5, 7.5, 1.8, PAL.hullPanelB, PAL.hullEdge, PAL.hullShadow);
      addRecessedPocket(B.trim, B.hull, fRightOut, 0, 0, 4.5, 120, 60, 2.2, 5.0, PAL.ivoryBase, PAL.hullDeep);

      // Trio of Knurled Rotary Trim Knobs set to distinct live bearings
      const knobAngles = [-48, 15, 68];
      for (let k = 0; k < 3; k++) {
        const kx = -34 + k * 25;
        addKnurledKnob(B.alloy, B.trim, fRightOut, kx, -6, 2.4, 7.6, 7.8, knobAngles[k]);
        addTelltaleLamp(
          B.alloy,
          k === 0 ? B.amberGlow : B.cyanGlow,
          fRightOut,
          kx,
          17,
          2.4,
          10,
          3.4,
          k === 0 ? PAL.amberWarm : PAL.emeraldPip
        );
      }

      // Concord Insurance Keyed Transponder Lock Cylinder + Guarded Aux Toggle on far right
      addKnurledKnob(B.alloy, B.alloy, fRightOut, 41, -10, 2.4, 6.2, 4.2, 90);
      addToggleSwitch(B.alloy, B.rubber, fRightOut, 41, 13, 2.4, 0.96, 22);

      for (const [bx, by] of [
        [-59, 30],
        [59, 30],
        [59, -30],
        [-59, -30],
      ]) {
        addHexBolt(B.alloy, B.rubber, fRightOut, bx, by, 4.5, 2.0, 1.2, PAL.brassBase);
      }

      // Twin armored power hoses sweeping from the right wing module down along the outer bulkhead (d >= 735!)
      addConduitTube(
        B.rubber,
        [P(1795, 708, 764), P(1826, 762, 752), P(1848, 845, 746), P(1862, 950, 742)],
        5.2,
        8,
        PAL.rubberBase,
        true,
        B.alloy,
        [0.25, 0.65]
      );
      addConduitTube(
        B.rubber,
        [P(1778, 712, 772), P(1808, 770, 760), P(1830, 852, 754), P(1844, 950, 750)],
        4.4,
        8,
        PAL.loomOlive,
        false,
        B.alloy,
        [0.25, 0.65]
      );
    }
  }
}

// -----------------------------------------------------------------------------
// ZONE 3: Canopy A-Pillars, Y-Knuckle Hearth-Lamp Nodes & Cam-Latch Hardware
// -----------------------------------------------------------------------------
function buildCanopyPillars(B) {
  // Sightline guarantee: x535..1316 y110..530 is 100% open space!
  // Left Y-knuckle sits at (454, 556, d=928) -> y=556 > 530 AND x=454 < 535.
  // Left A-pillar sweeps from (448, 548, d=928) to (18, 68, d=538) -> at y=530, inner edge x ~ 444 << 535!

  function addBoxStrut(p0, p1, halfW0, halfW1, depth0, depth1, coffers = 0, side = -1) {
    const steps = Math.max(2, coffers > 0 ? coffers * 2 + 1 : 4);
    const axis = norm3(sub3(p1, p0));
    const rings = [];

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const c = lerp3(p0, p1, t);
      // Slight aerodynamic outward bow along main canopy pillar
      const bow = coffers > 0 ? Math.sin(t * Math.PI) * 6.5 : 0;
      const center = [c[0] + side * bow, c[1] + bow * 0.25, c[2]];
      const toEye = norm3([-center[0], -center[1], -center[2]]);
      const lat = norm3(cross3(axis, toEye));
      const fwd = norm3(cross3(lat, axis)); // points roughly toward pilot (+Zish)

      const hw = halfW0 + (halfW1 - halfW0) * t;
      const hd = depth0 + (depth1 - depth0) * t;
      const ch = hw * 0.36;

      // 6-point chamfered girder cross-section around `center`
      const pt = (lx, lz) => add3(add3(center, scale3(lat, lx)), scale3(fwd, lz));
      rings.push({
        center,
        lat,
        fwd,
        hw,
        hd,
        loop: [
          pt(-hw + ch, hd),
          pt(hw - ch, hd),
          pt(hw, hd * 0.35),
          pt(hw * 0.86, -hd),
          pt(-hw * 0.86, -hd),
          pt(-hw, hd * 0.35),
        ],
      });
    }

    for (let i = 0; i < steps; i++) {
      const rA = rings[i];
      const rB = rings[i + 1];
      for (let k = 0; k < 6; k++) {
        const m = (k + 1) % 6;
        const isPilotFace = k === 0;
        const isBevel = k === 1 || k === 5;
        const midA = lerp3(rA.loop[k], rA.loop[m], 0.5);
        const outHint = norm3(sub3(midA, rA.center));
        B.hull.quad(
          rA.loop[k],
          rA.loop[m],
          rB.loop[m],
          rB.loop[k],
          isBevel ? PAL.hullEdge : isPilotFace ? PAL.hullRaised : PAL.hullShadow,
          isBevel ? 1.12 : isPilotFace ? 1.0 : 0.84,
          outHint
        );
      }

      // Stamped recessed lightening coffers + rivet pins on alternating bays of main A-pillars
      if (coffers > 0 && i % 2 === 1) {
        const midC = lerp3(rA.center, rB.center, 0.5);
        const segVec = sub3(rB.center, rA.center);
        const segLen = Math.hypot(segVec[0], segVec[1], segVec[2]);
        const fWeb = makeFrame(
          add3(midC, scale3(rA.fwd, (rA.hd + rB.hd) * 0.5 + 0.1)),
          rA.lat,
          norm3(segVec),
          rA.fwd
        );
        const wWeb = (rA.hw + rB.hw) * 0.58;
        addRecessedPocket(B.hull, B.hull, fWeb, 0, 0, 0, wWeb, segLen * 0.72, 3.2, 2.2, PAL.hullShadow, PAL.hullDeep);
        addHexBolt(B.alloy, B.rubber, fWeb, 0, segLen * 0.46, 0, 1.5, 1.0, PAL.steelLit);
      }
    }
  }

  for (const s of [-1, 1]) {
    const sx = (dx) => (s < 0 ? dx : 1851 - dx);

    // 3A. Signature Wayfarer Y-Knuckle Structural Node (x = 454 / 1397, y = 556, d = 928)
    const kPos = P(sx(454), 556, 928);
    const fKnuckle = makeFrame(kPos, [1, 0, 0], [0, 1, 0], [-s * 0.12, 0.14, 0.98]);
    addChamferModule(B.hull, fKnuckle, 0, 0, -14, 54, 30, 22, 9.5, 4.5, PAL.hullRaised, PAL.hullEdge, PAL.hullShadow);
    // Warm ivory inner bezel + glowing hearth-amber clearance telltale right in the Y-knuckle!
    addChamferModule(B.trim, fKnuckle, 0, 0, 8.1, 30, 13, 1.6, 3.2, 0.7, PAL.ivoryBase, PAL.ivoryLit, PAL.ivoryShadow);
    addTelltaleLamp(B.alloy, B.amberGlow, fKnuckle, 0, 0, 9.6, 19, 5.4, PAL.amberCore, PAL.brassBase);
    addHexBolt(B.alloy, B.rubber, fKnuckle, -19, 0, 8.1, 1.9, 1.2, PAL.steelBase);
    addHexBolt(B.alloy, B.rubber, fKnuckle, 19, 0, 8.1, 1.9, 1.2, PAL.steelBase);

    // Inner Y-brace leg anchoring onto upper monitor console shoulder (y = 556 -> 586, well below y=530!)
    addBoxStrut(P(sx(464), 560, 926), P(sx(518), 586, 906), 9.5, 11.5, 8.5, 9.5, 0, s);
    // Outer Y-brace leg anchoring onto wing coaming sill (y = 558 -> 600)
    addBoxStrut(P(sx(442), 560, 926), P(sx(382), 600, 916), 9.5, 12.0, 8.5, 10.0, 0, s);

    // 3B. Main Swept Diagonal Canopy A-Pillar (from knuckle (448, 548, d=928) to ceiling (18, 68, d=538))
    const pBot = P(sx(448), 548, 928);
    const pTop = P(sx(18), 68, 538);
    addBoxStrut(pBot, pTop, 11.5, 9.2, 11.0, 8.8, 5, s);

    // Parallel Stainless Hydraulic Damper & Loom Conduit running along outer flank of A-pillar
    addConduitTube(
      B.alloy,
      [
        P(sx(430), 548, 926),
        P(sx(308), 418, 824),
        P(sx(162), 255, 694),
        P(sx(10), 82, 546),
      ],
      3.4,
      8,
      PAL.steelBase,
      false,
      B.alloy,
      [0.18, 0.44, 0.7, 0.9]
    );

    // 3C. Canopy Pressure Cam-Latch & Red Anodized Manual Locking Dog (near lower pillar base, x ~ 396 < 535!)
    const latchBase = P(sx(396), 492, 878);
    const pillarDir = norm3(sub3(pTop, pBot));
    const latchOut = norm3([-s * 0.45, -0.15, 0.88]);
    const latchLat = norm3(cross3(pillarDir, latchOut));
    const fLatch = makeFrame(latchBase, latchLat, pillarDir, latchOut);

    addChamferModule(B.alloy, fLatch, 0, 0, 0, 18, 36, 7.5, 3.5, 1.8, PAL.steelBase, PAL.steelLit, PAL.steelDark);
    addChamferModule(B.alloy, fLatch, 0, -9, 7.5, 13, 10, 4.2, 2.0, 0.9, PAL.brassBase, PAL.brassLit, PAL.brassDark);
    // Red anodized cam-release lever
    addChamferModule(B.trim, fLatch, 0, 7, 7.5, 8.5, 20, 4.0, 2.0, 1.0, PAL.redGuard, PAL.redGuardLit, PAL.redGuardDark);
    addHexBolt(B.alloy, B.rubber, fLatch, 0, -9, 11.7, 2.1, 1.2, PAL.steelBright);
  }
}

// -----------------------------------------------------------------------------
// ZONE 4: Overhead Canopy Header Arch, Standby Compass Pod & Aft Ceiling Ribs
// -----------------------------------------------------------------------------
function buildCeilingFrame(B) {
  // Sightline guarantee: entire overhead structure stays at y <= 84 (26px clear above y = 110!).
  // Curves smoothly in 3D across x = -220 .. 2071, d = 468 at far flanks -> 638 at center bow,
  // and sweeps overhead aft to y = -125, d = 355 so upward G-motion shows real enclosed cabin ribs!

  const archSegs = 16;
  const xMin = -220;
  const xMax = 2071;

  const headerNode = (u) => {
    const sx = xMin + (xMax - xMin) * u;
    const normX = (sx - CX) / 925.5; // -1 at x=0, 0 at center, +1 at x=1851
    const r2 = Math.min(1.55, normX * normX);
    const dArch = 638 - 102 * r2; // 638 at center -> 536 at A-pillar corners (x=18 / 1833) -> 480 outboard
    const yBot = 74 - 5 * Math.max(0, 1 - r2); // 69 at center -> 74 at corners (strictly << 110!)
    const yMid = yBot - 24;
    const yTop = yBot - 38;
    return {
      sx,
      dArch,
      yBot,
      gasket: P(sx, yBot + 3.2, dArch + 6),
      botFront: P(sx, yBot, dArch),
      midFront: P(sx, yMid, dArch - 9),
      topFront: P(sx, yTop, dArch - 24),
      aftCeil: P(sx, -125, Math.max(352, dArch - 215)),
    };
  };

  const nodes = [];
  for (let i = 0; i <= archSegs; i++) nodes.push(headerNode(i / archSegs));

  for (let i = 0; i < archSegs; i++) {
    const A = nodes[i];
    const C = nodes[i + 1];

    // Dark rubber canopy seal gasket along upper glass boundary
    B.rubber.quad(A.gasket, C.gasket, C.botFront, A.botFront, PAL.rubberDark, 0.92, [0, -0.8, 0.6]);
    // Lower chamfered header bevel
    B.hull.quad(A.botFront, C.botFront, C.midFront, A.midFront, PAL.hullRaised, 1.04, [0, -0.25, 0.96]);
    // Upper header crown bevel
    B.hull.quad(A.midFront, C.midFront, C.topFront, A.topFront, PAL.hullEdge, 1.08, [0, -0.55, 0.82]);
    // Aft-sweeping acoustic ceiling liner panels above pilot's head
    B.hull.panelGrid(
      A.topFront,
      C.topFront,
      C.aftCeil,
      A.aftCeil,
      2,
      3,
      i % 2 === 0 ? PAL.hullDeep : PAL.hullShadow,
      0.86,
      [0, -0.88, 0.45],
      0.18,
      0.02
    );

    // Stamped recessed lightening coffers along the header arch (skipping center 2 bays where Compass Pod mounts)
    if (i >= 2 && i <= archSegs - 3 && i !== 7 && i !== 8) {
      const midPos = lerp3(
        lerp3(A.botFront, C.botFront, 0.5),
        lerp3(A.midFront, C.midFront, 0.5),
        0.5
      );
      const uVec = norm3(sub3(C.botFront, A.botFront));
      const vVec = norm3(sub3(A.midFront, A.botFront));
      const spanLen = Math.hypot(
        C.botFront[0] - A.botFront[0],
        C.botFront[1] - A.botFront[1],
        C.botFront[2] - A.botFront[2]
      );
      const fCoffer = makeFrame(midPos, uVec, vVec, [0, -0.3, 0.95]);
      addRecessedPocket(B.hull, B.hull, fCoffer, 0, 0, 0, spanLen * 0.72, 10.5, 3.4, 2.2, PAL.hullShadow, PAL.hullDeep);
    }

    // Longitudinal fore-aft ceiling structural T-ribs every 2 bays
    if (i % 2 === 1) {
      const ribFore = A.topFront;
      const ribAft = A.aftCeil;
      const ribMid = lerp3(ribFore, ribAft, 0.5);
      const uRib = [1, 0, 0];
      const vRib = norm3(sub3(ribAft, ribFore));
      const lenRib = Math.hypot(ribAft[0] - ribFore[0], ribAft[1] - ribFore[1], ribAft[2] - ribFore[2]);
      const fRib = makeFrame(ribMid, uRib, vRib, [0, -0.88, 0.45]);
      addChamferModule(B.hull, fRib, 0, 0, 0, 11, lenRib * 0.94, 5.5, 2.0, 1.5, PAL.hullBase, PAL.hullEdge, PAL.hullShadow);
    }
  }

  // 4 Heavy Machined Canopy Pressure-Seal Latches spaced symmetrically across the upper header beam
  for (const uLatch of [0.22, 0.37, 0.63, 0.78]) {
    const nL = headerNode(uLatch);
    const posL = lerp3(nL.botFront, nL.midFront, 0.45);
    const fSeal = makeFrame(posL, [1, 0, 0], [0, 0.95, 0.3], [0, -0.3, 0.95]);
    addChamferModule(B.alloy, fSeal, 0, 0, 0, 15, 20, 4.5, 2.5, 1.2, PAL.steelBase, PAL.steelLit, PAL.steelDark);
    addChamferModule(B.alloy, fSeal, 0, -2, 4.5, 9, 12, 2.8, 1.5, 0.8, PAL.brassBase, PAL.brassLit, PAL.brassDark);
    addHexBolt(B.alloy, B.rubber, fSeal, 0, 5, 4.5, 1.6, 1.0, PAL.steelBright);
  }

  // Compact Center Overhead Avionics, Standby Lubber Compass & Cabin Dome Lamp Pod (x ~ 808..1043, y <= 83 << 110!)
  const fOver = makeFrame(P(CX, 46, 616), [1, 0, 0], [0, 0.94, 0.34], [0, -0.34, 0.94]);
  addChamferModule(B.hull, fOver, 0, 0, 0, 168, 42, 8.5, 9.0, 3.0, PAL.hullPanelA, PAL.hullEdge, PAL.hullShadow);
  addRecessedPocket(B.trim, B.hull, fOver, 0, -4, 8.5, 62, 22, 3.0, 4.0, PAL.ivoryDark, PAL.hullDeep);

  // Standby Wet-Compass Glass Window + Cyan Degree Lubber Ticks (centered at x = 925.5, y ~ 54..74)
  addChamferModule(B.glass, fOver, 0, -4, 5.8, 52, 15, 1.2, 2.5, 0.4, PAL.glassSheen, PAL.glassCenter, PAL.glassEdge);
  for (let tick = -3; tick <= 3; tick++) {
    const isCenter = tick === 0;
    addChamferModule(
      isCenter ? B.amberGlow : B.cyanGlow,
      fOver,
      tick * 6.5,
      -4,
      7.1,
      isCenter ? 2.0 : 1.3,
      isCenter ? 9.5 : 5.5,
      0.5,
      0.2,
      0.1,
      isCenter ? PAL.amberCore : PAL.cyanBright,
      isCenter ? PAL.amberCore : PAL.cyanBright,
      isCenter ? PAL.amberWarm : PAL.cyanBright
    );
  }

  // Twin Warm Cabin Utility Dome Lamps + Guarded Micro-Breakers flanking the overhead compass
  for (const s of [-1, 1]) {
    addTelltaleLamp(B.alloy, B.amberGlow, fOver, s * 54, -5, 8.5, 26, 6.5, PAL.amberDome, PAL.brassBase);
    addToggleSwitch(B.alloy, B.rubber, fOver, s * 46, 10, 8.5, 0.72, -20);
    addToggleSwitch(B.alloy, B.rubber, fOver, s * 62, 10, 8.5, 0.72, -20);
    addHexBolt(B.alloy, B.rubber, fOver, s * 74, -13, 8.5, 1.8, 1.1, PAL.brassLit);
    addHexBolt(B.alloy, B.rubber, fOver, s * 74, 13, 8.5, 1.8, 1.1, PAL.brassLit);
  }

  // Striped Ochre/Red Overhead Canopy Jettison D-Handle tucked neatly in upper ceiling pocket (y ~ 18..36)
  addRecessedPocket(B.hull, B.rubber, fOver, 0, 12, 8.5, 52, 11, 2.8, 2.5, PAL.hullShadow, PAL.rubberDark);
  for (let st = -2; st <= 2; st++) {
    addChamferModule(
      B.trim,
      fOver,
      st * 8.5,
      12,
      6.4,
      6.8,
      6.5,
      2.4,
      1.0,
      0.6,
      st % 2 === 0 ? PAL.ochreStripe : PAL.redGuard,
      PAL.ochreStripe,
      PAL.rubberDark
    );
  }

  // Twin overhead braided avionics conduit runners curving aft along ceiling above pilot
  for (const s of [-1, 1]) {
    addConduitTube(
      B.rubber,
      [
        P(CX + s * 135, 36, 598),
        P(CX + s * 155, -18, 520),
        P(CX + s * 175, -82, 425),
      ],
      3.8,
      7,
      PAL.loomSlate,
      true,
      B.alloy,
      [0.35, 0.75]
    );
  }
}

// -----------------------------------------------------------------------------
// ZONE 5: Subtle Hand-Placed Edge Wear Facets (Retro Pixel-Art Painted Patina)
// -----------------------------------------------------------------------------
function buildSurfaceWearAccents(B) {
  // Small flush bevel-wear chips along high-contact cockpit edges echo the worn
  // naval-blue metal highlights of the Wayfarer reference art using pure geometry.
  const chips = [
    [418, 584.4, 901.2, 18, 1.6],
    [612, 584.4, 901.2, 14, 1.4],
    [1258, 584.4, 901.2, 16, 1.5],
    [1428, 584.4, 901.2, 15, 1.4],
    [393, 597.5, 901.3, 12, 1.6],
    [1456, 597.5, 901.3, 12, 1.6],
    [454, 843.2, 901.3, 22, 1.5],
    [940, 843.2, 901.3, 19, 1.5],
    [1385, 843.2, 901.3, 20, 1.5],
    [225, 725, 838, 18, 1.6],
    [1622, 725, 838, 18, 1.6],
  ];
  for (const [sx, sy, d, w, h] of chips) {
    const f = makeFrame(P(sx, sy, d - 0.15), [1, 0, 0], [0, 0.85, -0.5], [0, 0.5, 0.86]);
    addChamferModule(B.alloy, f, 0, 0, 0, w, h, 0.35, 0.5, 0.15, PAL.hullChip, PAL.steelLit, PAL.hullEdge);
  }
}

export function createShell() {
  const group = new THREE.Group();
  group.name = 'hestia-carbon-cockpit-shell';

  const buckets = {
    hull: new GeoBucket(),
    trim: new GeoBucket(),
    alloy: new GeoBucket(),
    rubber: new GeoBucket(),
    glass: new GeoBucket(),
    amberGlow: new GeoBucket(),
    cyanGlow: new GeoBucket(),
  };

  buildCenterConsole(buckets);
  buildWingConsoles(buckets);
  buildCanopyPillars(buckets);
  buildCeilingFrame(buckets);
  buildSurfaceWearAccents(buckets);

  const materials = {
    hull: new THREE.MeshStandardMaterial({
      name: 'hestia-carbon-hull',
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.24,
    }),
    trim: new THREE.MeshStandardMaterial({
      name: 'hestia-carbon-trim',
      vertexColors: true,
      roughness: 0.4,
      metalness: 0.14,
    }),
    alloy: new THREE.MeshStandardMaterial({
      name: 'hestia-carbon-alloy',
      vertexColors: true,
      roughness: 0.27,
      metalness: 0.76,
    }),
    rubber: new THREE.MeshStandardMaterial({
      name: 'hestia-carbon-rubber',
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
    }),
    glass: new THREE.MeshStandardMaterial({
      name: 'hestia-carbon-monitor-glass',
      vertexColors: true,
      roughness: 0.12,
      metalness: 0.08,
    }),
    amberGlow: new THREE.MeshLambertMaterial({
      name: 'hestia-carbon-amber-glow',
      vertexColors: true,
      emissive: new THREE.Color(0xff8c1a),
      emissiveIntensity: 0.82,
    }),
    cyanGlow: new THREE.MeshLambertMaterial({
      name: 'hestia-carbon-cyan-glow',
      vertexColors: true,
      emissive: new THREE.Color(0x1cc8ff),
      emissiveIntensity: 0.75,
    }),
  };

  for (const key of Object.keys(buckets)) {
    if (buckets[key].idx.length > 0) {
      group.add(buckets[key].toMesh(materials[key], `hestia-carbon-${key}`));
    }
  }

  return group;
}

export default createShell;
