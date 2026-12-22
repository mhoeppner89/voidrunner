import * as THREE from '../../vendor/three.module.min.js';
export const SHARDBELT_SHADER_KEY = 'rock-surface-v12-shardbelt-v1';
const LAMP_GLOW_RADIUS = 185;

// The fractured parent is identical across seeds. Store the fitted poses
// once so a cold launch never casts rays through the 134,540 triangles.
// shardbelt-art.test.mjs checks each against its fragment and every bore.
export const SHARDBELT_MARKERS = [
    {passageId:'heart', fragmentId:'parent-2', position:[-66.1628,-24.054,-1300.205], normal:[0.9728,-0.034834,-0.229012], tangent:[0.16622,0.046172,0.985007]},
    {passageId:'heart', fragmentId:'parent-1', position:[248.0412,78.1809,-839.4062], normal:[-0.632029,-0.767786,0.105095], tangent:[0.229572,0.200317,0.952455]},
    {passageId:'heart', fragmentId:'parent-9', position:[43.0479,34.3441,-322.5359], normal:[0.284194,0.898832,-0.333667], tangent:[-0.192903,0.121929,0.973613]},
    {passageId:'heart', fragmentId:'parent-9', position:[37.6772,-44.1799,-20.0543], normal:[-0.181129,0.981428,-0.063171], tangent:[-0.246073,-0.052615,0.967822]},
    {passageId:'heart', fragmentId:'parent-8', position:[100.2919,-169.1657,1081.9885], normal:[-0.505891,0.81531,0.281681], tangent:[0.277492,-0.041814,0.959818]},
    {passageId:'heart', fragmentId:'parent-8', position:[-12.9982,-140.9446,1567.4901], normal:[0.86707,0.479978,-0.133457], tangent:[0.043825,0.057425,0.997387]},
    {passageId:'chimney', fragmentId:'parent-8', position:[-381.5735,-810.1298,573.8171], normal:[-0.58991,0.083338,0.803157], tangent:[0.068278,0.997665,-0.001607]},
    {passageId:'chimney', fragmentId:'parent-8', position:[-334.3597,-292.647,695.475], normal:[-0.119875,0.286824,-0.950454], tangent:[0.50123,0.865299,-0.005088]},
    {passageId:'chimney', fragmentId:'parent-7', position:[187.633,374.6259,809.3511], normal:[-0.039324,0.265452,-0.963322], tangent:[0.373766,0.901704,0.217324]},
    {passageId:'chimney', fragmentId:'parent-7', position:[279.0651,686.8121,704.5404], normal:[-0.495383,-0.218966,0.840625], tangent:[0.064341,0.912002,0.405107]},
    {passageId:'chimney', fragmentId:'parent-7', position:[188.0874,757.6578,931.0007], normal:[0.589123,0.294271,-0.752555], tangent:[0.104553,0.935353,0.33791]},
    {passageId:'chimney', fragmentId:'parent-7', position:[318.9388,882.2417,784.781], normal:[-0.491227,-0.145532,0.858788], tangent:[0.108544,0.943495,0.313107]},
    {passageId:'crosscut', fragmentId:'parent-3', position:[-1092.8003,10.8049,-175.7686], normal:[0.086023,0.673366,-0.734287], tangent:[0.99671,-0.040607,-0.070139]},
    {passageId:'crosscut', fragmentId:'parent-5', position:[654.3895,24.0027,185.3237], normal:[0.052334,0.974423,0.218541], tangent:[0.94368,-0.037451,0.328734]},
    {passageId:'crosscut', fragmentId:'parent-5', position:[1211.3383,119.659,285.1803], normal:[-0.114663,-0.447537,0.886884], tangent:[0.967216,-0.210638,0.141858]},
];

// Wrap createRockMaterial's shader for Shardbelt's shattered parent rock only:
// layered mineral seams, warm Helios sun/rim vs cool subterranean shadow
// shading, clearer depth separation, and baked wall-glow from anchored lamps.
// Zero extra texture reads, zero realtime lights, unique program cache key.
export function enhanceShardbeltMaterial(material) {
    const baseCompile = material.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
        baseCompile?.call(material, shader, renderer);
        shader.vertexShader = shader.vertexShader
            .replace(
                'varying vec3 vRockPosition;',
                'varying vec3 vRockPosition;\nattribute float aLampGlow;\nvarying float vLampGlow;',
            )
            .replace(
                'vRockPosition=position;',
                'vRockPosition=position;\nvLampGlow=aLampGlow;',
            );
        shader.fragmentShader = shader.fragmentShader
            .replace(
                'varying vec3 vRockPosition;',
                'varying vec3 vRockPosition;\nvarying float vLampGlow;',
            )
            .replace(
                '#include <roughnessmap_fragment>',
                `#include <roughnessmap_fragment>
float shardBedCoord=dot(vRockPosition,vec3(0.17,0.95,-0.25))*0.0085+(rockStrata.x-0.5)*2.1+(rockDetail.x-0.5)*0.45;
float shardMacroBed=sin(shardBedCoord)*0.5+0.5;
float shardDarkBand=smoothstep(0.56,0.92,sin(shardBedCoord*0.55+1.4)*0.5+0.5);
float shardOchreBand=smoothstep(0.60,0.94,shardMacroBed)*(1.0-shardDarkBand*0.65);
float shardOpen=1.0-rockDetail.w*0.85;
float shardOreSeam=pow(clamp(rockStrata.w,0.0,1.0),1.3)*smoothstep(0.16,0.72,rockStrata.z)*shardOpen;
float shardCross=dot(vRockPosition,vec3(0.61,-0.36,0.70))*0.014+(rockStrata.x-0.5)*1.4+(rockDetail.x-0.5)*0.85;
float shardQuartz=(1.0-smoothstep(0.03,0.14,abs(fract(shardCross*0.35)-0.5)))*smoothstep(0.42,0.82,rockStrata.z)*shardOpen;
diffuseColor.rgb*=mix(vec3(1.0),vec3(0.66,0.73,0.86),shardDarkBand*0.58);
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.24,0.98,0.74)+vec3(0.045,0.022,0.006),shardOchreBand*0.50*shardOpen);
diffuseColor.rgb+=shardOreSeam*vec3(0.26,0.125,0.030)*(0.75+0.5*rockDetail.x);
diffuseColor.rgb+=shardQuartz*vec3(0.16,0.175,0.195)*(0.7+0.6*rockDetail.x);
diffuseColor.rgb*=(1.0-rockDetail.w*0.24);`,
            )
            .replace(
                'reflectedLight.directSpecular *= rockRim;',
                `reflectedLight.directSpecular *= rockRim;
float shardSun=clamp(rockSunVisibility,0.0,1.0);
float shardNdotV=clamp(dot(geometryNormal,geometryViewDir),0.0,1.0);
float shardFresnel=pow(1.0-shardNdotV,2.6);
float shardDepth=length(vViewPosition);
vec3 shardIndirectTint=mix(vec3(0.62,0.81,1.25),vec3(1.08,0.99,0.88),shardSun);
reflectedLight.indirectDiffuse*=shardIndirectTint;
reflectedLight.indirectSpecular*=shardIndirectTint;
reflectedLight.directDiffuse*=mix(vec3(0.86,0.93,1.10),vec3(1.24,1.06,0.84),shardSun);
float shardSunAlign=smoothstep(-0.25,0.75,dot(rockNormal,normalize(vec3(-0.405,0.162,0.900))));
vec3 shardWarmRim=vec3(0.44,0.25,0.095)*shardFresnel*shardSun*(0.35+0.65*shardSunAlign)*(1.0-rockDetail.w*0.6);
float shardDepthEdge=smoothstep(80.0,520.0,shardDepth);
vec3 shardCoolRim=vec3(0.055,0.098,0.175)*pow(1.0-shardNdotV,3.0)*(1.0-shardSun)*(0.45+0.55*shardDepthEdge)*(1.0-rockDetail.w*0.5);
float shardMineralCatch=(shardOreSeam*0.75+shardQuartz*0.45)*(0.25+0.75*shardFresnel);
vec3 shardMineralGlint=mix(vec3(0.05,0.06,0.09),vec3(0.24,0.14,0.05),shardSun)*shardMineralCatch;
reflectedLight.directDiffuse+=shardWarmRim+shardCoolRim+shardMineralGlint;
float shardWallLamp=vLampGlow*(0.72+0.56*rockDetail.x)*(1.0-rockDetail.w*0.62);
totalEmissiveRadiance+=vec3(0.95,0.44,0.10)*shardWallLamp;`,
            )
            .replace(
                '#include <opaque_fragment>',
                `float shardTunnelMist=smoothstep(240.0,1450.0,shardDepth)*(1.0-shardSun)*0.34;
float shardOuterMist=smoothstep(550.0,2200.0,shardDepth)*shardSun*0.16;
outgoingLight=mix(outgoingLight,vec3(0.030,0.054,0.115),shardTunnelMist);
outgoingLight=mix(outgoingLight,vec3(0.085,0.072,0.115),shardOuterMist);
#include <opaque_fragment>`,
            );
    };
    material.customProgramCacheKey = () => SHARDBELT_SHADER_KEY;
    return material;
}

// Bake localized warm amber bounce from each anchored survey marker into the
// terrain vertices (`aLampGlow`), so shadowed tunnel rock around each lamp
// glows naturally with zero realtime point lights.
export function bakeMarkerWallGlow(fragments, markers) {
    const reach = LAMP_GLOW_RADIUS;
    const reachSq = reach * reach;
    const lampPoints = markers.map(m => ({
        mx: m.position[0], my: m.position[1], mz: m.position[2],
        nx: m.normal[0], ny: m.normal[1], nz: m.normal[2],
        lx: m.position[0] + m.normal[0] * 10,
        ly: m.position[1] + m.normal[1] * 10,
        lz: m.position[2] + m.normal[2] * 10,
    }));

    for (const fragment of fragments) {
        const geo = fragment.geometry;
        const pos = geo.attributes.position.array;
        const norm = geo.attributes.normal.array;
        const count = geo.attributes.position.count;
        const glow = new Uint8Array(count);
        const sphere = geo.boundingSphere;
        const nearby = sphere
            ? lampPoints.filter(l => {
                const dx = l.lx - sphere.center.x, dy = l.ly - sphere.center.y, dz = l.lz - sphere.center.z;
                const r = sphere.radius + reach;
                return dx * dx + dy * dy + dz * dz <= r * r;
            })
            : lampPoints;

        if (nearby.length) {
            for (let i = 0; i < count; i++) {
                const i3 = i * 3;
                const px = pos[i3], py = pos[i3 + 1], pz = pos[i3 + 2];
                const vnx = norm[i3], vny = norm[i3 + 1], vnz = norm[i3 + 2];
                let sum = 0;
                for (let k = 0; k < nearby.length; k++) {
                    const l = nearby[k];
                    const dx = l.lx - px, dy = l.ly - py, dz = l.lz - pz;
                    const dSq = dx * dx + dy * dy + dz * dz;
                    if (dSq >= reachSq) continue;
                    const d = Math.sqrt(dSq);
                    const invD = d > 1e-4 ? 1 / d : 0;
                    const falloff = 1 - d / reach;
                    const ndl = vnx * dx * invD + vny * dy * invD + vnz * dz * invD;
                    const face = Math.max(0, Math.min(1, ndl * 0.72 + 0.28));
                    const plane = (px - l.mx) * l.nx + (py - l.my) * l.ny + (pz - l.mz) * l.nz;
                    const front = THREE.MathUtils.smoothstep(plane, -32, 12);
                    sum += falloff * falloff * face * front * 0.92;
                }
                glow[i] = Math.round(255 * Math.min(1, sum));
            }
        }
        geo.setAttribute('aLampGlow', new THREE.BufferAttribute(glow, 1, true));
    }
}

// Compact bolted rock-anchor collar geometry aligned along +Z (wall normal).
// Base extends to z = -4.5 so it seats solidly into uneven rock triangles;
// recessed collar rim rises to z = +2.6.
function createAnchorCollarGeometry() {
    const sides = 6;
    const positions = [];
    const normals = [];
    const indices = [];
    const ring = (radius, z) => {
        const pts = [];
        for (let i = 0; i < sides; i++) {
            const a = (i / sides) * Math.PI * 2 + Math.PI / 6;
            pts.push([Math.cos(a) * radius, Math.sin(a) * radius, z]);
        }
        return pts;
    };
    const pushQuad = (a, b, c, d) => {
        const base = positions.length / 3;
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
        for (const p of [a, b, c, d]) {
            positions.push(p[0], p[1], p[2]);
            normals.push(nx, ny, nz);
        }
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };

    const outerBase = ring(6.2, -4.5);
    const outerMid = ring(5.4, 0.8);
    const outerLip = ring(4.6, 2.6);
    const innerLip = ring(3.2, 2.5);
    const innerWell = ring(2.8, 0.9);
    for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        pushQuad(outerBase[i], outerBase[j], outerMid[j], outerMid[i]);
        pushQuad(outerMid[i], outerMid[j], outerLip[j], outerLip[i]);
        pushQuad(outerLip[i], outerLip[j], innerLip[j], innerLip[i]);
        pushQuad(innerLip[i], innerLip[j], innerWell[j], innerWell[i]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
}

// Faceted warm amber survey beacon lens seated inside the collar (z = +1.0..+3.1).
function createSurveyLensGeometry() {
    const geo = new THREE.CylinderGeometry(2.15, 2.95, 2.0, 6, 1, false);
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 0, 2.05);
    return geo;
}

// Single instanced view-aligned amber corona quad per marker: depth-tested,
// additive, zero textures, attenuated behind the rock hood so it only glows
// from the open bore side.
function createSurveyCoronaMesh(markers) {
    const count = markers.length;
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);

    const sites = new Float32Array(count * 3);
    const wallNormals = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const m = markers[i];
        sites[i * 3] = m.position[0] + m.normal[0] * 3.1;
        sites[i * 3 + 1] = m.position[1] + m.normal[1] * 3.1;
        sites[i * 3 + 2] = m.position[2] + m.normal[2] * 3.1;
        wallNormals[i * 3] = m.normal[0];
        wallNormals[i * 3 + 1] = m.normal[1];
        wallNormals[i * 3 + 2] = m.normal[2];
    }
    geo.setAttribute('aSite', new THREE.InstancedBufferAttribute(sites, 3));
    geo.setAttribute('aWallNormal', new THREE.InstancedBufferAttribute(wallNormals, 3));
    geo.instanceCount = count;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2350);

    const material = new THREE.ShaderMaterial({
        transparent: true,
        depthTest: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        vertexShader: `
attribute vec3 aSite;
attribute vec3 aWallNormal;
varying vec2 vQuad;
varying float vFade;
void main() {
    vec4 mvSite = modelViewMatrix * vec4(aSite, 1.0);
    float dist = max(1.0, -mvSite.z);
    vec3 viewNormal = normalize((modelViewMatrix * vec4(aWallNormal, 0.0)).xyz);
    vec3 toCam = normalize(-mvSite.xyz);
    float front = smoothstep(-0.35, 0.25, dot(viewNormal, toCam));
    float rangeFade = 1.0 - smoothstep(1050.0, 2100.0, dist);
    float reach = clamp(dist * 0.022, 13.0, 28.0);
    vQuad = position.xy;
    vFade = front * rangeFade;
    mvSite.xy += position.xy * reach;
    gl_Position = projectionMatrix * mvSite;
}`,
        fragmentShader: `
varying vec2 vQuad;
varying float vFade;
void main() {
    float r = length(vQuad);
    if (r > 1.0 || vFade <= 0.001) discard;
    float edge = 1.0 - smoothstep(0.55, 1.0, r);
    float core = exp(-r * r * 14.0);
    float halo = exp(-r * 3.4) * 0.36;
    float a = (core * 0.78 + halo) * edge * vFade;
    vec3 col = mix(vec3(0.95, 0.42, 0.07), vec3(1.40, 1.05, 0.56), core);
    gl_FragColor = vec4(col, a);
}`,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'shardbelt-survey-coronas';
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = true;
    mesh.raycast = () => {};
    return mesh;
}

// Build three lightweight instanced meshes (collar, lens, soft amber corona)
// for all anchored survey markers. Attached beneath a fragment mesh so direct
// children of asteroidTerrain stay strictly the ten rock fragment meshes.
export function createShardbeltMarkerMeshes(markers) {
    if (!markers?.length) return [];
    const count = markers.length;
    const collarGeo = createAnchorCollarGeometry();
    const lensGeo = createSurveyLensGeometry();
    const collarMat = new THREE.MeshStandardMaterial({
        color: 0x3b3532,
        roughness: 0.92,
        metalness: 0.35,
    });
    const lensMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.45, 0.82, 0.24),
    });

    const collars = new THREE.InstancedMesh(collarGeo, collarMat, count);
    const lenses = new THREE.InstancedMesh(lensGeo, lensMat, count);
    collars.name = 'shardbelt-survey-anchors';
    lenses.name = 'shardbelt-survey-lenses';

    const basis = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const zAxis = new THREE.Vector3();
    const yAxis = new THREE.Vector3();
    const xAxis = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
        const m = markers[i];
        pos.fromArray(m.position);
        zAxis.fromArray(m.normal).normalize();
        yAxis.fromArray(m.tangent).normalize();
        xAxis.crossVectors(yAxis, zAxis);
        if (xAxis.lengthSq() < 1e-4) xAxis.set(1, 0, 0).cross(zAxis);
        xAxis.normalize();
        yAxis.crossVectors(zAxis, xAxis).normalize();
        basis.makeBasis(xAxis, yAxis, zAxis).setPosition(pos);
        collars.setMatrixAt(i, basis);
        lenses.setMatrixAt(i, basis);
    }
    collars.instanceMatrix.needsUpdate = true;
    lenses.instanceMatrix.needsUpdate = true;

    const bounds = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2350);
    for (const mesh of [collars, lenses]) {
        mesh.boundingSphere = bounds.clone();
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.raycast = () => {};
    }

    return [collars, lenses, createSurveyCoronaMesh(markers)];
}
