import * as THREE from '../../vendor/three.module.min.js';
import {finishStartupWork} from './startupWork.js';

// Two small tiling maps carry the parent rock's surface. They are built once,
// shared by every terrain material and filtered through ordinary mipmaps.
//   detail  r = stone tone, g/b = height slope along u/v, a = open fracture
//   strata  r = bed tone,   g = slope across the beds,   b = weathering patch,
//           a = mineral seam
export const ROCK_DETAIL_SIZE = 256, ROCK_DETAIL_TILE = 230;
export const ROCK_STRATA_SIZE = Object.freeze([64, 256]), ROCK_STRATA_TILE = Object.freeze([1700, 310]);
// Bytes store slopes from -1 to 1. The mean tone keeps the vertex colours'
// overall brightness unchanged.
export const ROCK_SLOPE_RANGE = 1;

const hash = (x, y, salt) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(salt, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const byte = v => Math.min(255, Math.max(0, Math.round(v * 255)));

// Value noise from -1 to 1 on a lattice that repeats after px by py cells.
function lattice(px, py, salt) {
    const values = new Float32Array(px * py);
    for (let y = 0; y < py; y++) for (let x = 0; x < px; x++) values[y * px + x] = hash(x, y, salt) * 2 - 1;
    return (u, v) => {
        u = (u - Math.floor(u)) * px; v = (v - Math.floor(v)) * py;
        const x = Math.floor(u) % px, y = Math.floor(v) % py, x1 = (x + 1) % px, y1 = (y + 1) % py;
        let fx = u - Math.floor(u), fy = v - Math.floor(v);
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const a = values[y * px + x], b = values[y1 * px + x];
        return (a + (values[y * px + x1] - a) * fx) * (1 - fy) + (b + (values[y1 * px + x1] - b) * fx) * fy;
    };
}

// Broken blocks, longer along the beds than across them: distance to the
// nearest joint, plus a tilt and a step that belong to the block.
function blocks(cu, cv, salt) {
    const points = [];
    for (let y = 0; y < cv; y++) for (let x = 0; x < cu; x++)
        points.push([.1 + .8 * hash(x, y, salt), .1 + .8 * hash(x, y, salt + 1), hash(x, y, salt + 2) * 2 - 1, hash(x, y, salt + 3) * 2 - 1, hash(x, y, salt + 4) * 2 - 1]);
    const out = {joint: 0, tilt: 0, step: 0};
    return (u, v) => {
        u = (u - Math.floor(u)) * cu; v = (v - Math.floor(v)) * cv;
        const cx = Math.floor(u), cy = Math.floor(v);
        let near = Infinity, second = Infinity, dx = 0, dy = 0, block;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
            const point = points[((cy + j + cv) % cv) * cu + (cx + i + cu) % cu];
            const x = cx + i + point[0] - u, y = cy + j + point[1] - v, d = x * x + y * y;
            if (d < near) { second = near; near = d; dx = x; dy = y; block = point; }
            else if (d < second) second = d;
        }
        out.joint = Math.sqrt(second) - Math.sqrt(near);
        out.tilt = -(dx * block[2] / cu + dy * block[3] / cv);
        out.step = block[4];
        return out;
    };
}

function mapTexture(name, data, width, height, magFilter) {
    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    texture.name = name;
    texture.userData.shared = true;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = magFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 2; // Keeps tunnel walls readable at grazing angles.
    texture.needsUpdate = true;
    return texture;
}

export const buildRockDetail = size => finishStartupWork(rockDetail(size));
function* rockDetail(size = ROCK_DETAIL_SIZE) {
    const warpU = lattice(5, 5, 11), warpV = lattice(5, 5, 12), ragged = lattice(31, 31, 13), broad = lattice(4, 4, 14);
    const gateA = lattice(7, 7, 18), gateB = lattice(9, 6, 19), rubble = lattice(23, 23, 15), grain = lattice(61, 61, 16), grit = lattice(127, 127, 17);
    const large = blocks(3, 5, 21), small = blocks(8, 13, 31);
    const height = new Float32Array(size * size), tone = new Float32Array(size * size), crack = new Float32Array(size * size);
    let mean = 0;
    for (let y = 0, at = 0; y < size; y++) for (let x = 0; x < size; x++, at++) {
        if ((at & 2047) === 0) yield;
        const u = x / size, v = y / size, rough = ragged(u, v), warp = warpU(u, v), bend = warpV(u, v);
        const wu = u + warp * .045 + rough * .008, wv = v + bend * .035 - rough * .006;
        const patch = broad(u, v), stones = rubble(u, v), fine = grain(u, v), dust = grit(u, v), a = gateA(u, v), b = gateB(u, v);
        // Most joints only change the facet. A few stay open for part of their
        // length, so the surface never closes into a net of outlined cells.
        const big = large(wu, wv), seam = (1 - smooth(.015, .07, big.joint)) * smooth(.05, .5, a), bigStep = big.step, bigTilt = big.tilt;
        const chip = small(wu, wv), broken = smooth(-.3, .4, patch), hair = (1 - smooth(.02, .13, chip.joint)) * broken * smooth(.1, .6, b);
        // Long fractures cross the beds at a steep angle and die out.
        const run = 3 * u + v + warp * .22 + bend * .12 + rough * .025, line = Math.abs(run - Math.round(run));
        const split = (1 - smooth(.008, .03, line)) * smooth(-.15, .4, b);
        const open = Math.max(split, seam);
        // Two asymmetric, partly collapsed impact rims. Bake the lip and
        // bowl into the existing slopes so they catch the actual sunlight.
        const radius=Math.min(Math.hypot(u-.26,v-.72)*9,Math.hypot(u-.67,v-.27)*17)+rough*.1+warp*.13;
        const lip=1-smooth(.015,.25,Math.abs(radius-.9)),bowl=1-smooth(.28,.92,radius);
        height[at] = lip*.93-bowl*2.7+(bigTilt * .3 + chip.tilt * .42 * broken) * ROCK_DETAIL_TILE + bigStep * .7 + chip.step * .35 * broken
            - open * 2.2 - hair * .8 + stones * .85 + fine * .42 + dust * .12;
        tone[at] = lip*.125-bowl*.105+bigStep * .06 + chip.step * .06 * broken + patch * .05 + stones * .08 + fine * .1 + dust * .09;
        crack[at] = Math.min(1, open + hair * .5);
        mean += tone[at];
    }
    mean /= size * size;
    const slopes = new Float32Array(size * size * 2), scale = size / ROCK_DETAIL_TILE * .5, wrap = size - 1;
    const limit = v => Math.min(.92, Math.max(-.92, v / ROCK_SLOPE_RANGE));
    let meanU = 0, meanV = 0;
    for (let y = 0, at = 0; y < size; y++) for (let x = 0; x < size; x++, at++) {
        if ((at & 2047) === 0) yield;
        meanU += slopes[at * 2] = limit((height[y * size + ((x + 1) & wrap)] - height[y * size + ((x - 1) & wrap)]) * scale);
        meanV += slopes[at * 2 + 1] = limit((height[((y + 1) & wrap) * size + x] - height[((y - 1) & wrap) * size + x]) * scale);
    }
    // Steep joint walls are clipped, which would leave a small overall lean.
    meanU /= size * size; meanV /= size * size;
    const data = new Uint8Array(size * size * 4);
    for (let at = 0; at < size * size; at++) {
        if ((at & 8191) === 0) yield;
        data[at * 4] = byte(.5 + tone[at] - mean);
        data[at * 4 + 1] = byte(.5 + (slopes[at * 2] - meanU) * .5);
        data[at * 4 + 2] = byte(.5 + (slopes[at * 2 + 1] - meanV) * .5);
        data[at * 4 + 3] = byte(crack[at]);
    }
    return data;
}

export const buildRockStrata = size => finishStartupWork(rockStrata(size));
function* rockStrata([width, height] = ROCK_STRATA_SIZE) {
    // Beds of uneven thickness; each has its own tone and stands proud of, or
    // recedes behind, its neighbours.
    const beds = [];
    let edge = 0;
    for (let i = 0; edge < 1; i++) {
        beds.push({edge, tone: hash(i, 3, 41) * 2 - 1, relief: hash(i, 5, 42)});
        edge += .022 + .075 * hash(i, 7, 43) ** 2;
    }
    const bend = lattice(5, 2, 44), ripple = lattice(16, 5, 45), patch = lattice(7, 3, 46), vein = lattice(6, 4, 47), lamina = lattice(3, 97, 48);
    const relief = new Float32Array(width * height), tone = new Float32Array(width * height);
    let mean = 0;
    for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at++) {
        if ((at & 2047) === 0) yield;
        const u = x / width, v = y / height;
        let w = v + bend(u, v) * .03 + ripple(u, v) * .008; w -= Math.floor(w);
        let i = beds.length - 1;
        while (beds[i].edge > w) i--;
        const bed = beds[i], next = beds[(i + 1) % beds.length], end = i + 1 < beds.length ? next.edge : 1;
        const blend = smooth(end - .008, end, w), parting = 1 - smooth(0, .009, Math.min(w - bed.edge, end - w));
        relief[at] = (bed.relief + (next.relief - bed.relief) * blend) * 2.6 - parting * .8;
        tone[at] = (bed.tone + (next.tone - bed.tone) * blend) * .3 + lamina(u, w) * .12 - parting * .2;
        mean += tone[at];
    }
    mean /= width * height;
    const data = new Uint8Array(width * height * 4), scale = height / ROCK_STRATA_TILE[1] * .5;
    for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at++) {
        if ((at & 2047) === 0) yield;
        const u = x / width, v = y / height;
        const slope = (relief[((y + 1) % height) * width + x] - relief[((y + height - 1) % height) * width + x]) * scale;
        data[at * 4] = byte(.5 + tone[at] - mean);
        data[at * 4 + 1] = byte(.5 + slope / (2 * ROCK_SLOPE_RANGE));
        data[at * 4 + 2] = byte(.5 + patch(u, v) * .5);
        data[at * 4 + 3] = byte(1 - smooth(.02, .075, Math.abs(vein(u, v) - .08)));
    }
    return data;
}

let maps;
export function* prepareRockSurface() {
    if (maps) return maps;
    const detail = yield* rockDetail(), strata = yield* rockStrata();
    return maps ??= {
        detail: mapTexture('shardbelt-rock-detail', detail, ROCK_DETAIL_SIZE, ROCK_DETAIL_SIZE, THREE.LinearFilter),
        strata: mapTexture('shardbelt-rock-strata', strata, ...ROCK_STRATA_SIZE, THREE.LinearFilter),
    };
}

export function rockSurfaceMaps() {
    return maps ?? finishStartupWork(prepareRockSurface());
}

// Attach the maps to the terrain material. Projection uses the two strongest
// axes of the surface normal, and the second is only read inside the narrow
// band where they blend. Close walls reuse the map once more at a finer scale.
// That is two texture reads on most pixels and four at most.
// Mipmaps flatten the slopes with distance, so relief needs no fade of its own.
export function applyRockSurface(shader, {detail, strata}) {
    shader.uniforms.rockDetailMap = {value: detail};
    shader.uniforms.rockStrataMap = {value: strata};
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRockPosition;')
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
#ifdef USE_INSTANCING
// Soften the facets on the small deformed icosahedra without moving a vertex.
objectNormal=normalize(mix(normal,normalize(position),.26));
#endif`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
// Transform unit rocks to field units. The per-instance offset gives each
// repeated mesh a different slice through the beds and fracture pattern.
vRockPosition=(instanceMatrix*vec4(position*1.45,1.0)).xyz;
#else
vRockPosition=position;
#endif`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRockPosition;
uniform sampler2D rockDetailMap;
uniform sampler2D rockStrataMap;
const vec3 rockBed=vec3(.1602,.9612,-.2243);
vec2 rockPlane(vec3 p,int axis){return axis==0?p.zy:axis==1?p.xz:p.xy;}
vec3 rockSlope(vec2 s,int axis){return axis==0?vec3(0.0,s.y,s.x):axis==1?vec3(s.x,0.0,s.y):vec3(s,0.0);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
// The field root only translates, so world axes are also the rock's axes.
vec3 rockNormal=inverseTransformDirection(normalize(vNormal),viewMatrix);
vec3 rockFacing=abs(rockNormal);
int rockMajor=rockFacing.x>rockFacing.y?(rockFacing.x>rockFacing.z?0:2):(rockFacing.y>rockFacing.z?1:2);
int rockMinor=rockFacing.x<=rockFacing.y?(rockFacing.x<=rockFacing.z?0:2):(rockFacing.y<=rockFacing.z?1:2);
int rockMiddle=3-rockMajor-rockMinor;
float rockSecond=max(min(rockFacing.x,rockFacing.y),min(max(rockFacing.x,rockFacing.y),rockFacing.z));
float rockLead=max(rockFacing.x,max(rockFacing.y,rockFacing.z))-rockSecond;
vec3 rockCoord=vRockPosition*${(1 / ROCK_DETAIL_TILE).toFixed(8)},rockDx=dFdx(rockCoord),rockDy=dFdy(rockCoord);
// Oblique, low-frequency faults cross multiple repetitions of the fine map.
vec2 fold=abs(fract(vec2(dot(rockCoord,vec3(.21,-.055,.16)),dot(rockCoord,vec3(.12,.27,-.11))))-.5)*2.;
float fault=fold.x*.63+fold.y*.37;
rockCoord+=vec3(.34,-.16,.19)*(fault-.5);
vec4 rockDetail=textureGrad(rockDetailMap,rockPlane(rockCoord,rockMajor),rockPlane(rockDx,rockMajor),rockPlane(rockDy,rockMajor));
vec3 rockGradient=rockSlope(rockDetail.yz-.5,rockMajor);
float rockBlend=.5-.5*smoothstep(0.0,.15,rockLead);
if(rockBlend>0.0){
vec4 rockOther=textureGrad(rockDetailMap,rockPlane(rockCoord,rockMiddle)+.37,rockPlane(rockDx,rockMiddle),rockPlane(rockDy,rockMiddle));
rockGradient=mix(rockGradient,rockSlope(rockOther.yz-.5,rockMiddle),rockBlend);
rockDetail=mix(rockDetail,rockOther,rockBlend);
}
// Grain for the last few hundred units, gone before it could shimmer.
float rockFootprint=max(dot(rockDx,rockDx),dot(rockDy,rockDy));
float rockNear=(1.0-smoothstep(.0012,.0032,sqrt(rockFootprint)))*(1.0-smoothstep(.25,.5,rockBlend));
if(rockNear>0.0){
vec4 rockGrain=textureGrad(rockDetailMap,rockPlane(rockCoord,rockMajor)*5.7+.21,rockPlane(rockDx,rockMajor)*5.7,rockPlane(rockDy,rockMajor)*5.7);
rockGradient+=rockSlope(rockGrain.yz-.5,rockMajor)*rockNear*.85;
rockDetail.x+=(rockGrain.x-.484-rockGrain.w*.2)*rockNear*1.1;
}
vec4 rockStrata=texture2D(rockStrataMap,vec2(dot(vRockPosition,vec3(.78,.05,.62))*${(1 / ROCK_STRATA_TILE[0]).toFixed(8)},dot(vRockPosition,rockBed)*${(1 / ROCK_STRATA_TILE[1]).toFixed(8)}));
float rockWear=smoothstep(.25,.75,rockStrata.z);
float plate=smoothstep(.24,.81,fault*.71+rockStrata.z*.29);
float shelf=1.-smoothstep(.0,.046,abs(fault-.52+(rockStrata.z-.5)*.16));
rockGradient+=rockBed*shelf*(rockDetail.x-.5);
rockGradient=(rockGradient*mix(.65,1.15,rockWear)+rockBed*(rockStrata.y-.5)*mix(1.0,.45,rockWear))*${(2 * ROCK_SLOPE_RANGE).toFixed(1)};
// The 1.08 returns the light that fractures and relief take away.
diffuseColor.rgb*=(1.08+(rockDetail.x-.5)*1.5+(rockStrata.x-.5)*mix(.95,.45,rockWear))*(1.0-rockDetail.w*mix(.35,.6,rockWear));
float geode=rockStrata.w*(1.0-rockDetail.w)*smoothstep(.38,.62,rockDetail.x);
diffuseColor.rgb*=mix(vec3(.71,.74,.85),vec3(1.37,1.14,.91),plate)*(1.-shelf*.28);
diffuseColor.rgb+=geode*mix(vec3(.055,.078,.096),vec3(.18,.091,.022),plate);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
rockNormal=normalize(rockNormal-(rockGradient-rockNormal*dot(rockNormal,rockGradient)));
normal=normalize((viewMatrix*vec4(rockNormal,0.0)).xyz);`);
}
