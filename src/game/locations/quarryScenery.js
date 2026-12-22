import * as THREE from 'three';
import {finishStartupWork, runStartupWork} from '../startupWork.js';
import {seededRandom} from '../random.js';
import {getAsteroidBaseMeshes} from '../worldData.js';

// Rock finishes for two authored asteroid sites. The instanced rocks, their
// transforms and their collision triangles stay exactly as worldData.js makes
// them. Everything here is baked once when the site is built:
//   tile    a 256px joint pattern, r = stone tone, g/b = slope, a = joint gap
//   strata  Outer Fork's coloured beds, a = relief across the beds
//   air     a coarse grid of the site, r = open sky, g = lamp light
//   sun     the rocks' depth seen from the fixed sun, so walls shade each other
// All coordinates are site-local units with world axes.
const OUTER_FORK = 'kestrel-gap:outer-fork', KILN = 'ember-drift:kiln';
const TILE = 256, STRATA = [64, 512], SUN = 512;

const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const byte = v => Math.round(clamp01(v) * 255);
const hash = (x, y, salt) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(salt, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// Value noise from -1 to 1 that repeats after nx by ny cells.
function lattice(nx, ny, salt) {
    const at = (x, y) => hash(x % nx, y % ny, salt) * 2 - 1;
    const values = Float32Array.from({length: (nx + 1) * (ny + 1)}, (_, i) => at(i % (nx + 1), Math.floor(i / (nx + 1))));
    return (u, v) => {
        u = (u - Math.floor(u)) * nx; v = (v - Math.floor(v)) * ny;
        const x = Math.floor(u), y = Math.floor(v), i = y * (nx + 1) + x;
        let fx = u - x, fy = v - y;
        fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
        const a = values[i] + (values[i + 1] - values[i]) * fx, b = values[i + nx + 1] + (values[i + nx + 2] - values[i + nx + 1]) * fx;
        return a + (b - a) * fy;
    };
}

// Broken blocks. A low jitter gives the even cells of cooled basalt; a high
// one gives the wedges of a frost-split cliff.
function* jointTile(cells, jitter, relief, closed) {
    const points = [];
    for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) points.push([
        .5 + (y % 2 ? .25 : -.25) * (1 - jitter) + (hash(x, y, 3) - .5) * jitter, .5 + (hash(x, y, 4) - .5) * jitter,
        hash(x, y, 5) * 2 - 1, hash(x, y, 6) * 2 - 1, hash(x, y, 7) * 2 - 1]);
    const warp = lattice(5, 5, 8), bend = lattice(5, 5, 9), chips = lattice(19, 19, 10), grain = lattice(53, 53, 11), grit = lattice(128, 128, 12), broad = lattice(3, 3, 13), gate = lattice(6, 6, 14);
    const height = new Float32Array(TILE * TILE), data = new Uint8Array(TILE * TILE * 4);
    for (let y = 0, at = 0; y < TILE; y++) for (let x = 0; x < TILE; x++, at++) {
        if ((at & 1023) === 0) yield;
        const u = x / TILE, v = y / TILE, chip = chips(u, v), fine = grain(u, v), dust = grit(u, v), patch = broad(u, v);
        const cu = (u + warp(u, v) * .035 * jitter + chip * .005) * cells, cv = (v + bend(u, v) * .035 * jitter + fine * .003) * cells;
        const cx = Math.floor(cu), cy = Math.floor(cv);
        let near = 9, second = 9, dx = 0, dy = 0, block;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
            const point = points[((cy + j + cells) % cells) * cells + (cx + i + cells) % cells];
            const px = cx + i + point[0] - cu, py = cy + j + point[1] - cv, d = px * px + py * py;
            if (d < near) { second = near; near = d; dx = px; dy = py; block = point; }
            else if (d < second) second = d;
        }
        // Closed joints only change the facet, so no net of outlines forms.
        const gap = Math.sqrt(second) - Math.sqrt(near) + (closed ? smooth(-.42, .12, gate(u, v) + chip * .25) * .6 : 0);
        height[at] = relief * (block[4] * .5 - (dx * block[2] + dy * block[3]) * .9 - (1 - smooth(0, .16, gap)) * 1.3) + chip * .9 + fine * .5 + dust * .16;
        data[at * 4] = byte(.5 + block[4] * .07 + patch * .1 + chip * .12 + fine * .13 + dust * .11);
        data[at * 4 + 3] = byte(gap);
    }
    const last = TILE - 1;
    for (let y = 0, at = 0; y < TILE; y++) for (let x = 0; x < TILE; x++, at++) {
        if ((at & 1023) === 0) yield;
        data[at * 4 + 1] = byte(.5 + (height[y * TILE + ((x + 1) & last)] - height[y * TILE + ((x - 1) & last)]) * .16);
        data[at * 4 + 2] = byte(.5 + (height[((y + 1) & last) * TILE + x] - height[((y - 1) & last) * TILE + x]) * .16);
    }
    return data;
}

// Outer Fork's beds from the bottom up: colour, thickness, and how far the bed
// stands proud of the wall.
const BEDS = [
    ['#2f2230', 46, .2], ['#5b3230', 40, .7], ['#6f3f33', 34, .55], ['#8a5a3c', 30, .3], ['#c0a07a', 12, .9], ['#74402f', 44, .5],
    ['#2b2a33', 13, .1], ['#9a653f', 36, .8], ['#8b5439', 26, .65], ['#d5c2a0', 21, 1], ['#4b6f6b', 9, .35], ['#4d2e38', 58, .4],
    ['#8d5337', 34, .75], ['#c3a478', 9, .95], ['#6f3c30', 40, .55], ['#7c4a36', 36, .7], ['#292630', 14, .05], ['#a3733f', 38, .85],
    ['#dccdaf', 28, 1], ['#7d4a38', 50, .5], ['#4f7a72', 7, .3], ['#46303d', 66, .35], ['#905f42', 44, .7],
];
function* strataTile() {
    const [width, height] = STRATA, total = BEDS.reduce((sum, bed) => sum + bed[1], 0), colour = new THREE.Color();
    let edge = 0;
    const beds = BEDS.map(([hex, thickness, relief]) => {
        colour.set(hex);
        const start = edge; edge += thickness / total;
        // Bytes in an sRGB texture hold the display colour, so mix them there.
        return {start, end: edge, rgb: colour.getRGB({}, THREE.SRGBColorSpace), relief};
    });
    const bend = lattice(4, 3, 21), ripple = lattice(14, 9, 22), lamina = lattice(3, 150, 23), patch = lattice(6, 5, 24);
    const relief = new Float32Array(width * height), data = new Uint8Array(width * height * 4);
    for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at++) {
        if ((at & 1023) === 0) yield;
        const u = x / width, v = y / height;
        let w = v + bend(u, v) * .012 + ripple(u, v) * .0035; w -= Math.floor(w);
        const index = beds.findIndex(bed => w < bed.end), bed = beds[index < 0 ? beds.length - 1 : index];
        const inside = Math.min(w - bed.start, bed.end - w), parting = 1 - smooth(0, .0045, inside);
        const light = 1 + lamina(u, w) * .2 + patch(u, v) * .16 - parting * .35;
        relief[at] = bed.relief * 5 * smooth(0, .006, inside) + lamina(u, w) * 1.1;
        data[at * 4] = byte(bed.rgb.r * light); data[at * 4 + 1] = byte(bed.rgb.g * light); data[at * 4 + 2] = byte(bed.rgb.b * light);
    }
    for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at++)
        data[at * 4 + 3] = byte(.5 + (relief[((y + 1) % height) * width + x] - relief[((y + height - 1) % height) * width + x]) * .12);
    return data;
}

function repeating(name, data, width, height, srgb) {
    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    texture.name = name;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 2;
    texture.needsUpdate = true;
    return texture;
}

// The drawn triangles of every rock, in site coordinates.
function siteTriangles(nodes, location) {
    const bases = getAsteroidBaseMeshes(), matrix = new THREE.Matrix4(), point = new THREE.Vector3(), scale = new THREE.Vector3(), turn = new THREE.Quaternion();
    return nodes.map(node => {
        const source = bases[(node.shape ?? 0) % bases.length].geometry.getAttribute('position'), out = new Float32Array(source.count * 3);
        const center = node.position.map((v, axis) => v - location.position[axis]);
        matrix.compose(point.fromArray(center), turn.setFromEuler(new THREE.Euler(...node.rotation)), scale.fromArray(node.scale).multiplyScalar(node.radius));
        for (let i = 0; i < source.count; i++) point.fromBufferAttribute(source, i).applyMatrix4(matrix).toArray(out, i * 3);
        return {node, center, triangles: out, inverse: matrix.clone().invert()};
    });
}

// First wall met along a ray. Only used to seat lamps while building the site.
function seat(rocks, origin, direction, reach) {
    const ray = new THREE.Ray(new THREE.Vector3(...origin), new THREE.Vector3(...direction).normalize());
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
    let nearest = reach, found;
    for (const {triangles} of rocks) for (let i = 0; i < triangles.length; i += 9) {
        a.fromArray(triangles, i); b.fromArray(triangles, i + 3); c.fromArray(triangles, i + 6);
        if (!ray.intersectTriangle(a, b, c, true, hit)) continue;
        const distance = hit.distanceTo(ray.origin);
        if (distance >= nearest) continue;
        nearest = distance;
        found = {point: hit.clone(), normal: new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize()};
    }
    return found;
}

// An orthographic depth image from the sun, rasterised once on the CPU.
function* sunMap(rocks, sun) {
    const toSun = new THREE.Vector3(...sun).normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(toSun).normalize(), up = new THREE.Vector3().crossVectors(toSun, right);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const flat = rocks.map(({triangles}) => {
        const out = new Float32Array(triangles.length);
        for (let i = 0; i < triangles.length; i += 3) {
            const x = triangles[i], y = triangles[i + 1], z = triangles[i + 2];
            const s = out[i] = x * right.x + y * right.y + z * right.z, t = out[i + 1] = x * up.x + y * up.y + z * up.z;
            out[i + 2] = x * toSun.x + y * toSun.y + z * toSun.z;
            minX = Math.min(minX, s); maxX = Math.max(maxX, s); minY = Math.min(minY, t); maxY = Math.max(maxY, t);
        }
        return out;
    });
    minX -= 30; minY -= 30;
    const scaleX = SUN / (maxX + 30 - minX), scaleY = SUN / (maxY + 30 - minY), depth = new Float32Array(SUN * SUN).fill(-1e6);
    for (const points of flat) for (let i = 0; i < points.length; i += 9) {
        if (i % (9 * 32) === 0) yield;
        const ax = (points[i] - minX) * scaleX, ay = (points[i + 1] - minY) * scaleY, bx = (points[i + 3] - minX) * scaleX, by = (points[i + 4] - minY) * scaleY;
        const cx = (points[i + 6] - minX) * scaleX, cy = (points[i + 7] - minY) * scaleY, area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
        if (area <= 1e-6) continue; // Faces turned away sit behind the lit skin.
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(SUN - 1, Math.ceil(Math.max(ax, bx, cx)));
        for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(SUN - 1, Math.ceil(Math.max(ay, by, cy))); y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const px = x + .5, py = y + .5;
            const v = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / area, w = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / area;
            if (v < 0 || w < 0 || v + w > 1) continue;
            const z = points[i + 2] + v * (points[i + 5] - points[i + 2]) + w * (points[i + 8] - points[i + 2]), at = y * SUN + x;
            if (z > depth[at]) depth[at] = z;
        }
    }
    const texture = new THREE.DataTexture(depth, SUN, SUN, THREE.RedFormat, THREE.FloatType);
    texture.name = 'quarry-sun-depth';
    texture.needsUpdate = true;
    return {texture, toSun, right: right.multiplyScalar(scaleX), up: up.multiplyScalar(scaleY), offset: new THREE.Vector2(-minX * scaleX, -minY * scaleY)};
}

// How much sky a point can see, from the share of rock around it, and the
// pools of light under the lamps.
function* airGrid(rocks, lamps, cell, reach) {
    const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = min.clone().negate(), p = new THREE.Vector3();
    for (const {triangles} of rocks) for (let i = 0; i < triangles.length; i += 3) { p.fromArray(triangles, i); min.min(p); max.max(p); }
    min.subScalar(reach * 1.5); max.addScalar(reach * 1.5);
    const size = max.clone().sub(min), [nx, ny, nz] = size.toArray().map(v => Math.max(4, Math.ceil(v / cell)));
    let solid = new Float32Array(nx * ny * nz), next = new Float32Array(solid.length);
    for (const {inverse, triangles} of rocks) {
        yield;
        const box = new THREE.Box3().setFromArray(triangles), low = box.min.sub(min).divide(size), high = box.max.sub(min).divide(size);
        const last = [nx, ny, nz], from = low.toArray().map((v, i) => Math.max(0, Math.floor(v * last[i]))), to = high.toArray().map((v, i) => Math.min(last[i] - 1, Math.ceil(v * last[i])));
        for (let z = from[2]; z <= to[2]; z++) for (let y = from[1]; y <= to[1]; y++) for (let x = from[0]; x <= to[0]; x++) {
            p.set((x + .5) / nx, (y + .5) / ny, (z + .5) / nz).multiply(size).add(min).applyMatrix4(inverse);
            if (p.lengthSq() < .62) solid[(z * ny + y) * nx + x] = 1;
        }
    }
    // Two running box sums per axis are close to a round falloff.
    const radius = Math.max(1, Math.round(reach / cell / 2));
    for (const [count, stride] of [[nx, 1], [ny, nx], [nz, nx * ny], [nx, 1], [ny, nx], [nz, nx * ny]]) {
        let lines = 0;
        for (let base = 0; base < solid.length; base += stride * count) for (let start = base; start < base + stride; start++) {
            if ((lines++ & 127) === 0) yield;
            let sum = 0;
            for (let i = 0; i < radius; i++) sum += solid[start + Math.min(count - 1, i) * stride];
            for (let i = 0; i < count; i++) {
                if (i + radius < count) sum += solid[start + (i + radius) * stride];
                if (i - radius - 1 >= 0) sum -= solid[start + (i - radius - 1) * stride];
                next[start + i * stride] = sum / (2 * radius + 1);
            }
        }
        [solid, next] = [next, solid];
    }
    // A Gaussian light pool separates along the three axes. Evaluate the
    // exponential once per coordinate instead of once per lamp per voxel.
    const pools = lamps.map(({light, pool, power}) => {
        const profile = (axis, count) => Float32Array.from({length: count}, (_, i) => {
            const d = (min[axis] + (i + .5) / count * size[axis] - light[axis]) / pool;
            return Math.exp(-d * d);
        });
        return {x: profile('x', nx), y: profile('y', ny), z: profile('z', nz), power};
    });
    const data = new Uint8Array(solid.length * 2);
    for (let z = 0, at = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, at++) {
        if ((at & 2047) === 0) yield;
        let glow = 0;
        for (const lamp of pools) glow += lamp.x[x] * lamp.y[y] * lamp.z[z] * lamp.power;
        data[at * 2] = byte(1 - smooth(.04, .72, solid[at])); data[at * 2 + 1] = byte(glow * .5);
    }
    const texture = new THREE.Data3DTexture(data, nx, ny, nz);
    texture.name = 'quarry-air';
    texture.format = THREE.RGFormat;
    texture.unpackAlignment = 1;
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return {texture, min, scale: new THREE.Vector3(1, 1, 1).divide(size)};
}

const SHARED_FRAGMENT = `
varying vec3 vSite;
varying vec3 vFacet;
varying vec3 vRound;
uniform sampler2D quarryTile;
uniform highp sampler3D quarryAir;
uniform highp sampler2D quarrySunMap;
uniform vec3 quarryAirMin;
uniform vec3 quarryAirScale;
uniform vec3 quarryToSun;
uniform vec3 quarrySunRight;
uniform vec3 quarrySunUp;
uniform vec2 quarrySunOffset;
#ifdef QUARRY_FORK
uniform sampler2D quarryStrata;
#endif
// One projection axis per triangle: it follows the flat facet normal, so the
// pattern never changes direction or needs a blend inside a face.
vec2 quarryPlane(vec3 p,int axis){return axis==0?p.zy:axis==1?p.xz:p.xy;}
vec3 quarrySlope(vec2 s,int axis){return axis==0?vec3(0.0,s.y,s.x):axis==1?vec3(s.x,0.0,s.y):vec3(s,0.0);}
// Four fixed comparisons in the baked image, weighted like one soft texel.
float quarrySunlight(vec3 p){
vec2 at=vec2(dot(p,quarrySunRight),dot(p,quarrySunUp))+quarrySunOffset-.5;
if(any(lessThan(at,vec2(0.0)))||any(greaterThan(at,vec2(${(SUN - 2).toFixed(1)}))))return 1.0;
ivec2 cell=ivec2(at);vec2 f=fract(at);float depth=dot(p,quarryToSun)+18.0;
vec4 lit=step(vec4(texelFetch(quarrySunMap,cell,0).r,texelFetch(quarrySunMap,cell+ivec2(1,0),0).r,
texelFetch(quarrySunMap,cell+ivec2(0,1),0).r,texelFetch(quarrySunMap,cell+ivec2(1,1),0).r),vec4(depth));
return mix(mix(lit.x,lit.y,f.x),mix(lit.z,lit.w,f.x),f.y);}`;

const FACET = `
vec3 quarryFacet=normalize(vFacet),quarryAbs=abs(quarryFacet);
int quarryAxis=quarryAbs.y>.74?1:quarryAbs.x>quarryAbs.z?0:2;
vec2 quarryUv=quarryPlane(vSite,quarryAxis);
float quarryWall=quarryAxis==1?0.0:1.0;
// The body of the rock rounds each facet a little, which hides the low count.
vec3 quarryNormal=normalize(mix(quarryFacet,normalize(vRound),.38));
vec3 quarryGradient=vec3(0.0);vec3 quarryGlow=vec3(0.0);float quarryRough=1.0;`;

const FORK_COLOUR = `
vec4 quarryStone=texture2D(quarryTile,quarryUv/vec2(230.0,quarryAxis==1?230.0:520.0));
float quarryGrain=texture2D(quarryTile,quarryUv/61.0+.17).x-.5;
// The beds dip gently, fold, and slip a little from one broken face to the next.
float quarryHeight=vSite.y+vSite.x*.11-vSite.z*.055+sin(vSite.x*.0021+vSite.z*.0013)*42.0+sin(vSite.z*.0043-vSite.x*.0017+1.7)*18.0
+dot(quarryFacet,vec3(17.0,0.0,-23.0))+(quarryStone.x-.5)*15.0;
vec4 quarryBed=texture2D(quarryStrata,vec2(dot(vSite.xz,vec2(.8,.6))/1500.0,quarryHeight/860.0));
float quarryJoint=1.0-smoothstep(.02,.15,quarryStone.w);
float quarryTone=1.0+(quarryStone.x-.5)*1.7+quarryGrain*1.1;
vec3 quarryColour=quarryBed.rgb*quarryTone;
// Dark mineral varnish has run down the sheltered faces.
float quarryStreak=texture2D(quarryTile,vec2(quarryUv.x/390.0+.13,vSite.y/3100.0)).x;
quarryColour*=1.0-smoothstep(.49,.66,quarryStreak)*quarryWall*vec3(.56,.62,.55);
// Pale dust lies on the ledges.
float quarryLedge=smoothstep(.28,.74,quarryNormal.y+(quarryStone.x-.5)*1.1+quarryGrain*.4);
quarryColour=mix(quarryColour,vec3(.33,.235,.18)*quarryTone,quarryLedge*.75);
quarryColour*=1.0-quarryJoint*.72;
quarryGradient=quarrySlope(quarryStone.yz-.5,quarryAxis)*2.3+vec3(0.0,(quarryBed.w-.5)*2.6*(1.0-quarryLedge),0.0);
diffuseColor.rgb=max(quarryColour,0.0);`;

const KILN_COLOUR = `
// Cooling columns stand upright, so their cells stretch down the walls.
vec4 quarryStone=texture2D(quarryTile,quarryUv/vec2(118.0,quarryAxis==1?118.0:470.0));
vec4 quarryBroad=texture2D(quarryTile,quarryUv/900.0+(quarryStone.x-.5)*.016+.31);
float quarryJoint=1.0-smoothstep(.02,.16,quarryStone.w);
float quarryRing=length(vSite.xz);
// Heat remains low on the inner wall and beneath the broken rim.
float quarryHeat=(1.0-smoothstep(560.0,860.0,quarryRing))*(1.0-smoothstep(70.0,370.0,vSite.y+(quarryBroad.x-.5)*260.0));
quarryHeat=max(quarryHeat,(1.0-smoothstep(700.0,1000.0,quarryRing))*(1.0-smoothstep(-.7,-.15,quarryFacet.y))*.8);
float quarryGrain=texture2D(quarryTile,quarryUv/57.0+.17).x-.5;
vec3 quarryColour=mix(vec3(.005,.009,.016),vec3(.023,.031,.045),quarryStone.x)*(1.0+(quarryBroad.x-.5)*1.8+quarryGrain*1.4);
// Iron in the old flows has rusted.
float quarryRust=smoothstep(.50,.70,quarryBroad.x+quarryGrain*.25);
quarryColour=mix(quarryColour,vec3(.060,.019,.011)*(.5+quarryStone.x+quarryGrain),quarryRust*.55);
float quarryAsh=smoothstep(.48,.88,quarryNormal.y+(quarryStone.x-.5)*.9+quarryGrain*.5)*(1.0-quarryHeat*.7);
quarryColour=mix(quarryColour,vec3(.092,.105,.125)*(.6+quarryStone.x*.8+quarryGrain*.5),quarryAsh*.85);
quarryGradient=quarrySlope((quarryStone.yz-.5)*vec2(1.0,quarryAxis==1?1.0:.3),quarryAxis)*2.0*(1.0-quarryAsh*.6);
quarryColour*=1.0-quarryJoint*.66*(1.0-quarryAsh*.6);
// Working faces beside the mouth: level benches cut through drilled holes.
float quarryCut=quarryWall*smoothstep(130.0,170.0,vSite.z)*(1.0-smoothstep(900.0,980.0,quarryRing))*smoothstep(120.0,135.0,vSite.y)*(1.0-smoothstep(330.0,345.0,vSite.y))*step(quarryBroad.x,.60);
if(quarryCut>0.0){
float bench=fract(vSite.y/70.0),hole=quarryUv.x*.785,drill=(1.0-smoothstep(.35,1.4,fwidth(hole)))*(1.0-smoothstep(.47,.56,quarryStone.x+(quarryBroad.x-.5)));
quarryColour=mix(quarryColour,vec3(.040,.045,.053)*(.5+quarryStone.x+quarryGrain*1.4)*(1.0+drill*.22*cos(hole)),quarryCut*.8);
quarryColour*=1.0-quarryCut*.6*(1.0-smoothstep(.0,.09,bench));
// Survey paint marks the top of each bench.
quarryColour=mix(quarryColour,vec3(.27,.23,.12),quarryCut*smoothstep(.86,.875,bench)*(1.0-smoothstep(.915,.93,bench))*step(.62,fract(quarryUv.x/71.0))*smoothstep(.40,.52,quarryStone.x+quarryGrain)*.8);
quarryGradient=mix(quarryGradient,quarrySlope(vec2(-sin(hole)*.38*drill,0.0),quarryAxis)+quarryGradient*.35,quarryCut);
quarryHeat*=1.0-quarryCut*.8;
}
float quarryVein=quarryBroad.w+(1.0-smoothstep(.35,.62,quarryHeat))*.12;
float quarryCore=quarryHeat*(1.0-smoothstep(.008,.022+.034*quarryHeat,quarryVein));
float quarryHalo=quarryHeat*(1.0-smoothstep(.0,.24,quarryVein));
// Sulphur and glassy slag edge the hot seams.
quarryColour=mix(quarryColour,vec3(.15,.095,.028),quarryHeat*smoothstep(.12,.2,quarryVein)*(1.0-smoothstep(.26,.42,quarryVein))*smoothstep(.48,.56,quarryStone.x)*.5);
quarryColour*=1.0-quarryHalo*.55;
quarryRough=mix(.95,.52,clamp(quarryHalo*1.6,0.0,1.0)*(1.0-quarryAsh));
quarryGlow=quarryHalo*quarryHalo*vec3(.30,.024,.001)*(.4+quarryStone.x)+quarryCore*mix(vec3(.75,.085,.004),vec3(1.9,.72,.10),quarryCore*quarryCore);
// Small joints between the columns stay red near the widest seams.
quarryGlow+=quarryJoint*quarryHalo*quarryHalo*vec3(.36,.034,.002);
diffuseColor.rgb=quarryColour;`;

function rockMaterial(kind, look, textures, sun, air) {
    const material = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 0, fog: false});
    material.name = 'quarry-' + kind;
    // Named on the material so the flight preparation uploads them and the
    // renderer releases them with the site.
    material.quarryTile = textures.tile; material.quarrySunMap = sun.texture; material.quarryAir = air.texture;
    if (textures.strata) material.quarryStrata = textures.strata;
    const v3 = color => `vec3(${color.map(v => v.toFixed(4)).join()})`;
    const beginLights = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
        '$&\ndirectLight.color*=UNROLLED_LOOP_INDEX==0?quarrySun*' + look.sun.toFixed(2) + ':quarryOpen;');
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, {
            quarryTile: {value: textures.tile}, quarryStrata: {value: textures.strata}, quarryAir: {value: air.texture}, quarrySunMap: {value: sun.texture},
            quarryAirMin: {value: air.min}, quarryAirScale: {value: air.scale}, quarryToSun: {value: sun.toSun},
            quarrySunRight: {value: sun.right}, quarrySunUp: {value: sun.up}, quarrySunOffset: {value: sun.offset},
        });
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vSite;\nvarying vec3 vFacet;\nvarying vec3 vRound;')
            .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
mat3 quarryTurn=mat3(instanceMatrix);
vec3 quarryInverse=1.0/vec3(dot(quarryTurn[0],quarryTurn[0]),dot(quarryTurn[1],quarryTurn[1]),dot(quarryTurn[2],quarryTurn[2]));
vSite=(instanceMatrix*vec4(position,1.0)).xyz;vFacet=quarryTurn*(normal*quarryInverse);vRound=normalize(quarryTurn*(position*quarryInverse));
#else
vSite=position;vFacet=normal;vRound=normal;
#endif`);
        shader.fragmentShader = (kind === 'fork' ? '#define QUARRY_FORK\n' : '') + shader.fragmentShader
            .replace('#include <common>', '#include <common>\n' + SHARED_FRAGMENT)
            .replace('#include <color_fragment>', FACET + (kind === 'fork' ? FORK_COLOUR : KILN_COLOUR))
            .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=quarryRough;')
            .replace('#include <normal_fragment_maps>', `quarryNormal=normalize(quarryNormal-(quarryGradient-quarryNormal*dot(quarryNormal,quarryGradient)));
normal=normalize((viewMatrix*vec4(quarryNormal,0.0)).xyz);
vec4 quarrySpace=texture(quarryAir,(vSite+quarryFacet*${look.probe.toFixed(1)}-quarryAirMin)*quarryAirScale);
float quarryOpen=mix(.16,1.0,quarrySpace.x);
float quarrySun=dot(quarryFacet,quarryToSun)>-.25?quarrySunlight(vSite+quarryFacet*10.0+quarryNormal*((quarryStone.x-.5)*26.0)):0.0;`)
            // Broken stone keeps only a trace of the default gloss.
            .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=mix(1.0,.3,smoothstep(.5,.95,quarryRough));')
            .replace('#include <lights_fragment_begin>', beginLights)
            // Dry rock needs one blurred sky read, not a second for gloss.
            .replace('#include <lights_fragment_maps>', `#if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
iblIrradiance+=PI*textureCubeUV(envMap,envMapRotation*inverseTransformDirection(geometryNormal,viewMatrix),1.0).rgb*envMapIntensity;
#endif`)
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
reflectedLight.indirectDiffuse*=quarryOpen*${look.fill.toFixed(3)};
reflectedLight.indirectDiffuse+=diffuseColor.rgb*(${v3(look.bounce)}*quarryOpen+${v3(look.lamp)}*quarrySpace.y*2.0);
${kind === 'kiln' ? `// Light from the seams spreads over the inner wall and the undersides.
float quarryEmber=(1.0-smoothstep(540.0,900.0,quarryRing))*(1.0-smoothstep(20.0,430.0,vSite.y))*(.35+.65*clamp(.5-quarryNormal.y*.8,0.0,1.0));
reflectedLight.indirectDiffuse+=(diffuseColor.rgb+.008)*vec3(1.9,.34,.05)*quarryEmber;` : ''}`)
            .replace('#include <opaque_fragment>', `outgoingLight+=quarryGlow;
// A trace of dust in the light separates the near wall from the far one.
outgoingLight=mix(outgoingLight,${v3(look.haze)},.24*(1.0-exp(-max(0.0,length(vViewPosition)-250.0)/1700.0)));
#include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => `quarry-${kind}-v1`;
    return material;
}

// A bracket, a hood and a lens, about five units proud of the rock.
function lampGeometry() {
    const parts = [[[5.2, 5.2, 1], [0, 0, .3], .05], [[1.4, 1.4, 3], [0, 0, 1.8], .035], [[4.6, 2.6, 2.4], [0, 0, 3.6], .06], [[3.6, 1.7, .7], [0, 0, 5], 2.6]];
    const positions = [], normals = [], colors = [];
    for (const [size, at, shade] of parts) {
        const box = new THREE.BoxGeometry(...size).translate(...at).toNonIndexed();
        positions.push(...box.attributes.position.array); normals.push(...box.attributes.normal.array);
        for (let i = 0; i < box.attributes.position.count; i++) colors.push(shade, shade, shade);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
}
function lampMesh(id, lamps) {
    const mesh = new THREE.InstancedMesh(lampGeometry(), new THREE.MeshBasicMaterial({vertexColors: true, fog: false}), lamps.length);
    const forward = new THREE.Vector3(0, 0, 1), turn = new THREE.Quaternion(), matrix = new THREE.Matrix4(), scale = new THREE.Vector3(1, 1, 1);
    lamps.forEach((lamp, index) => {
        mesh.setMatrixAt(index, matrix.compose(lamp.point, turn.setFromUnitVectors(forward, lamp.normal), scale));
        mesh.setColorAt(index, lamp.color);
    });
    mesh.name = id + '-guide-lamps';
    mesh.raycast = () => {};
    mesh.computeBoundingSphere();
    return mesh;
}

// Lamp halos and drifting motes share one draw, in place of the plain dust.
function airPoints(id, lamps, motes) {
    const count = lamps.length + motes.length, positions = new Float32Array(count * 3), colors = new Float32Array(count * 3), sizes = new Float32Array(count);
    [...lamps.map(lamp => ({at: lamp.light, color: lamp.color, size: lamp.halo, gain: .5})), ...motes].forEach(({at, color, size, gain}, index) => {
        at.toArray(positions, index * 3); sizes[index] = size;
        colors[index * 3] = color.r * gain; colors[index * 3 + 1] = color.g * gain; colors[index * 3 + 2] = color.b * gain;
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('moteSize', new THREE.BufferAttribute(sizes, 1));
    const material = new THREE.PointsMaterial({size: 1, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false});
    material.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float moteSize;')
            .replace('gl_PointSize = size;', 'gl_PointSize = size * moteSize;')
            // Motes at the canopy fade instead of filling the view.
            .replace('#include <fog_vertex>', 'gl_PointSize=min(gl_PointSize,96.0);\nvColor*=smoothstep(8.0,60.0,-mvPosition.z);\n#include <fog_vertex>');
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
float moteFade=clamp(1.0-length(gl_PointCoord-.5)*2.0,0.0,1.0);
diffuseColor.rgb*=moteFade*moteFade;`);
    };
    material.customProgramCacheKey = () => 'quarry-motes-v1';
    const points = new THREE.Points(geometry, material);
    points.name = id + '-dust';
    points.raycast = () => {};
    return points;
}

const lampAt = (found, color, power, pool, halo) => found && {
    ...found, color: new THREE.Color(color), power, pool, halo, light: found.point.clone().addScaledVector(found.normal, 7),
};

// The passage's centre line, matching the wall course in worldData.js.
const FORK_COURSE = [[-430, 1450], [-370, 770], [-110, 260], [270, -150], [430, -590], [250, -1220]];
function* forkLamps(rocks) {
    const lamps = [];
    for (let i = 0; i < FORK_COURSE.length - 1; i++) for (const part of [.15, .65]) {
        yield;
        const [ax, az] = FORK_COURSE[i], [bx, bz] = FORK_COURSE[i + 1], x = ax + (bx - ax) * part, z = az + (bz - az) * part;
        // Amber to port and mint to starboard for a pilot heading north.
        for (const side of [-1, 1]) lamps.push(lampAt(seat(rocks, [x, 60 + part * 70, z], [side, .04, 0], 620), side < 0 ? 0xffa63d : 0x63f0cf, .8, 105, 44));
    }
    // Two lamps show the lip of the overhang from below.
    for (const x of [-90, 150]) lamps.push(lampAt(seat(rocks, [x, 300, 230], [0, 1, 0], 700), 0xffd9a0, .9, 130, 52));
    return lamps.filter(Boolean);
}
function* kilnLamps(rocks) {
    const lamps = [];
    for (let i = 0; i < 12; i++) {
        if (i === 2 || i === 3) continue;
        yield;
        const angle = (i + .28) * Math.PI / 6, work = i <= 1 || i >= 4 && i <= 6;
        lamps.push(lampAt(seat(rocks, [0, 262, 0], [Math.cos(angle), 0, Math.sin(angle)], 900), work ? 0xffe0a6 : 0xff9b42, work ? .95 : .5, work ? 115 : 80, work ? 56 : 34));
    }
    // A pair on the outer shoulders marks the open mouth.
    for (const [x, z] of [[505, 900], [-300, 1050]]) lamps.push(lampAt(seat(rocks, [x, 230, z], [0, 0, -1], 900), 0x7fe9ff, .7, 90, 60));
    return lamps.filter(Boolean);
}

function forkMotes(random) {
    return Array.from({length: 130}, () => {
        const leg = Math.floor(random() * (FORK_COURSE.length - 1)), part = random(), [ax, az] = FORK_COURSE[leg], [bx, bz] = FORK_COURSE[leg + 1];
        return {at: new THREE.Vector3(ax + (bx - ax) * part + (random() - .5) * 620, -260 + random() * 900, az + (bz - az) * part + (random() - .5) * 200),
            color: new THREE.Color(random() < .75 ? 0xd9a071 : 0xe9d5b5), size: 2.5 + random() * 4.5, gain: .22 + random() * .3};
    });
}
function kilnMotes(random) {
    // Embers thin out as they rise from the inner wall.
    return Array.from({length: 130}, (_, index) => {
        const angle = random() * Math.PI * 2, ember = index % 5 < 3, height = random() ** 1.7;
        return {at: new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(180 + Math.sqrt(random()) * 380).setY(-60 + height * 640),
            color: new THREE.Color(ember ? 0xff6a1c : 0x8f8580), size: ember ? 2 + random() * 3 : 4 + random() * 5, gain: ember ? .9 - height * .5 : .2};
    });
}

const LOOKS = {
    [OUTER_FORK]: {kind: 'fork', cell: 88, reach: 230, probe: 60, sun: .74, fill: .5, bounce: [.07, .035, .022], lamp: [1.5, 1.12, .74], haze: [.085, .045, .055], lamps: forkLamps, motes: forkMotes},
    [KILN]: {kind: 'kiln', cell: 50, reach: 150, probe: 40, sun: .9, fill: .72, bounce: [.06, .03, .015], lamp: [2.6, 1.75, .95], haze: [.045, .028, .030], lamps: kilnLamps, motes: kilnMotes},
};

// The patterns never change, so a return visit only uploads them again.
const tiles = {};
const preparations = new WeakMap();
export const isQuarry = id => id === OUTER_FORK || id === KILN;

function* bakeQuarry(location, nodes, sunPosition, job) {
    const look = LOOKS[location.id];
    const pattern = tiles[look.kind] ??= look.kind === 'fork'
        ? {tile: yield* jointTile(5, .95, 1.5, true), strata: yield* strataTile()}
        : {tile: yield* jointTile(6, .5, 1.7, false)};
    // Loose boulders lie outside the workings and neither shade nor carry lamps.
    const rocks = siteTriangles(nodes.filter(node => !node.id.includes('-asteroid-')), location);
    yield;
    const lamps = yield* look.lamps(rocks);
    const sun = yield* sunMap(rocks, sunPosition);
    const air = yield* airGrid(rocks, lamps, look.cell, look.reach);
    return job.result = {pattern, lamps, sun, air};
}

// Start on approach. A pilot who crosses early finishes the very same
// iterator. A cancelled approach holds only CPU data for this field's lifetime.
export function warmQuarryScenery(location, nodes, sunPosition) {
    const pending = preparations.get(nodes);
    if (pending) return pending.ready;
    const job = {};
    preparations.set(nodes, job);
    job.work = bakeQuarry(location, nodes, sunPosition, job);
    return job.ready = runStartupWork(job.work, 1.5);
}

export function createQuarryScenery(location, nodes, sunPosition) {
    const look = LOOKS[location.id];
    if (!look) return undefined;
    const job = preparations.get(nodes);
    preparations.delete(nodes);
    const {pattern, lamps, sun, air} = job?.result ?? finishStartupWork(job?.work ?? bakeQuarry(location, nodes, sunPosition, {}));
    const textures = {tile: repeating(`quarry-${look.kind}-joints`, pattern.tile, TILE, TILE)};
    if (pattern.strata) textures.strata = repeating('quarry-fork-strata', pattern.strata, ...STRATA, true);
    const random = seededRandom('quarry-air:' + location.id);
    return {
        material: rockMaterial(look.kind, look, textures, sun, air),
        details: [lampMesh(location.id, lamps), airPoints(location.id, lamps, look.motes(random))],
    };
}
