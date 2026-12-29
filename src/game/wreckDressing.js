import * as THREE from 'three';
import {createFlightEffectMaterial} from './flightDepth.js';
import {GRAVEYARD_MODEL_WRECKS, wreckSectionDelta} from './graveyardLayout.js';
import {WRECK_DRESSING_SITES} from './wreckDressingSites.js';

// Ruptured bulkheads, dying emergency lamps and coolant leaks on the Mourning
// Line. All ruptures share one instanced draw and all leaks another. The lamps
// are no scene lights: the hull shader adds a small amber wash around them.
export const WRECK_LAMPS = 5;
export const wreckTime = {value: 0};
const LAMP = [1.36, .34, 0]; // above the rupture, in rupture radii
const WASH = 4.6;
// Staggered, with two or three of them glowing as an Arena start opens.
export const wreckLampPhase = index => [.05, .93, .55, .12, .38][index];

// A long, slow swell with dark stretches between, never a flash.
export const WRECK_LAMP_GLSL = `
float wreckLamp(float time,float phase){
    float swell=.5+.5*sin(time*.42+phase*6.2832),charge=.5+.5*sin(time*.17+phase*11.);
    float relay=smoothstep(-.96,-.73,sin(time*.89+phase*37.));
    return smoothstep(.22,.86,swell)*(.35+.65*charge)*relay;
}
const vec3 WRECK_AMBER=vec3(1.,.36,.055);`;

const Y = new THREE.Vector3(0, 1, 0);
// Pose in the source model's own frame, lamp towards the site's turn angle.
function sitePose(site, scale = 1) {
    const normal = new THREE.Vector3(...site.normal);
    const rotation = new THREE.Quaternion().setFromUnitVectors(Y, normal)
        .multiply(new THREE.Quaternion().setFromAxisAngle(Y, site.turn));
    return new THREE.Matrix4().compose(new THREE.Vector3(...site.point), rotation, new THREE.Vector3().setScalar(site.radius * scale));
}

// Lamp positions for the hull shader (xyz and wash radius), before any section
// is displaced, exactly like the paint coordinates.
export function wreckLampUniform(file, centre, length) {
    const lamps = Array.from({length: WRECK_LAMPS}, () => new THREE.Vector4(0, 0, 0, 0)); // zero radius: unused
    for (const [i, site] of (WRECK_DRESSING_SITES[file] ?? []).entries()) {
        const p = new THREE.Vector3(...LAMP).applyMatrix4(sitePose(site)).sub(centre).divideScalar(length);
        lamps[i].set(p.x, p.y, p.z, site.radius * WASH / length);
    }
    return lamps;
}

// Placement of every rupture relative to the field centre.
export function wreckDressingPlacements(wrecks = GRAVEYARD_MODEL_WRECKS) {
    const placements = [];
    for (const config of wrecks) {
        const wreck = new THREE.Matrix4().compose(new THREE.Vector3(...config.local),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(...config.rotation)), new THREE.Vector3().setScalar(config.scale));
        for (const [i, site] of (WRECK_DRESSING_SITES[config.file] ?? []).entries()) {
            const matrix = sitePose(site), delta = wreckSectionDelta(config, site.section);
            if (delta) matrix.premultiply(new THREE.Matrix4().compose(new THREE.Vector3(...delta.position),
                new THREE.Quaternion().setFromEuler(new THREE.Euler(...delta.rotation)), new THREE.Vector3(1, 1, 1)));
            placements.push({wreck: config.id, matrix: matrix.premultiply(wreck), phase: wreckLampPhase(i), vent: Boolean(site.vent)});
        }
    }
    return placements;
}

// Unit rupture, outward along +Y: burnt opening, plates curled out of the
// hull, snapped frames, two pipe stubs and the lamp on its bracket.
function ruptureGeometry() {
    const position = [], color = [], glow = [];
    const tri = (a, b, c, tone, light = 0) => {
        position.push(...a, ...b, ...c);
        for (let i = 0; i < 3; i++) { color.push(...tone); glow.push(light); }
    };
    const quad = (a, b, c, d, tone, light) => { tri(a, b, c, tone, light); tri(a, c, d, tone, light); };
    const box = ([x, y, z], [w, h, d], turn, tone, light) => {
        const c = Math.cos(turn), s = Math.sin(turn);
        const p = (i, j, k) => [x + i * w * c + k * d * s, y + j * h, z - i * w * s + k * d * c];
        const v = [p(-1,-1,-1), p(1,-1,-1), p(1,-1,1), p(-1,-1,1), p(-1,1,-1), p(1,1,-1), p(1,1,1), p(-1,1,1)];
        for (const [a, b, e, f] of [[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]]) quad(v[a], v[b], v[e], v[f], tone, light);
    };
    const burnt = [.012,.015,.018], char = [.05,.055,.06], steel = [.26,.29,.31], paint = [.15,.2,.24];
    const rim = [.98,.74,1.05,.82,.93,.68,1.02,.8,.9,1.06,.72], lift = [.26,.42,.18,.36,.22,.46,.3,.17,.4,.24,.33];
    const at = (r, y, turn) => [Math.cos(turn) * r, y, Math.sin(turn) * r], step = Math.PI * 2 / rim.length;
    for (let i = 0; i < rim.length; i++) {
        const j = (i + 1) % rim.length, a = i * step, b = a + step, m = a + step * (.35 + .3 * (i % 2));
        tri([0, .06, 0], at(rim[j], .09, b), at(rim[i], .09, a), burnt);
        // Scorched collar down to the plating, then the torn plate itself.
        const outA = at(rim[i] * 1.22, -.12, a), outB = at(rim[j] * 1.22, -.12, b);
        quad(at(rim[i], .1, a), at(rim[j], .1, b), outB, outA, char);
        if (i % 4 !== 3) {
            const tip = at((rim[i] + rim[j]) * .5 * (i % 3 ? 1.16 : .82), lift[i], m);
            tri(at(rim[i] * 1.04, .06, a + .04), at(rim[j] * 1.04, .06, b - .04), tip, i % 2 ? steel : paint);
        }
    }
    for (const [z, x, w, turn] of [[-.42,-.28,.42,.06],[-.05,.3,.5,-.05],[.36,-.2,.46,.1]]) box([x, .12, z], [w, .035, .035], turn, steel);
    for (const [x, z] of [[-.34,.12],[.22,-.24]]) box([x, .17, z], [.055, .13, .055], .5, paint);
    // Pipe insulation and a pair of torn looms bridging the open frames.
    // Two crossed strips keep each cable legible from either side on a flyby.
    const copper=[.51,.19,.052], tubing=[.085,.11,.14];
    for(const [x,z] of [[-.34,.12],[.22,-.24]]){
        quad([x-.056,.303,z-.056],[x-.056,.303,z+.056],[x+.056,.303,z+.056],[x+.056,.303,z-.056],copper);
        quad([x-.035,.306,z-.035],[x-.035,.306,z+.035],[x+.035,.306,z+.035],[x+.035,.306,z-.035],burnt);
    }
    const cable=(path,tone)=>{
        for(let i=1;i<path.length;i++){
            const a=path[i-1],b=path[i],color=i===path.length-1?copper:tone;
            for(const dim of [0,1]){
                const side=(p,n)=>{const v=p.slice();v[dim]+=n*.016;return v;};
                quad(side(a,-1),side(a,1),side(b,1),side(b,-1),color);
            }
        }
    };
    cable([[-.34,.28,.12],[-.44,.37,.03],[-.46,.4,-.14],[-.4,.31,-.34],[-.33,.14,-.42]],tubing);
    cable([[.22,.28,-.24],[.33,.42,-.15],[.4,.46,.08],[.36,.34,.23],[.21,.16,.32]],copper);
    for(let i=0;i<5;i++){
        const x=-.54+i*.112,z=-.405-i*.007;
        quad([x-.033,.158,z-.021],[x-.033,.158,z+.021],[x+.033,.158,z+.021],[x+.033,.158,z-.021],char);
    }
    box([1.36, .02, 0], [.19, .1, .31], 0, paint);
    for (const z of [-.29, .29]) box([1.36, .18, z], [.15, .07, .025], 0, steel);
    box([1.36, .17, 0], [.12, .07, .25], 0, [.2, .12, .05], 1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.setAttribute('lens', new THREE.Float32BufferAttribute(glow, 1));
    geometry.computeVertexNormals();
    return geometry;
}

function createRuptures(placements) {
    const geometry = ruptureGeometry();
    geometry.setAttribute('phase', new THREE.InstancedBufferAttribute(Float32Array.from(placements, p => p.phase), 1));
    const material = new THREE.MeshStandardMaterial({vertexColors:true, flatShading:true, side:THREE.DoubleSide, roughness:.86, metalness:.3});
    material.onBeforeCompile = shader => {
        shader.uniforms.wreckTime = wreckTime;
        shader.vertexShader = 'attribute float lens;attribute float phase;varying float vLens;varying float vPhase;varying vec3 vRupture;\n' +
            shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLens=lens;vPhase=phase;vRupture=position;');
        shader.fragmentShader = `uniform float wreckTime;varying float vLens;varying float vPhase;varying vec3 vRupture;${WRECK_LAMP_GLSL}\n` +
            shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
                // Recessed cooling banks and exposed deck ends behind the
                // torn ribs. Fade the fine grid before it can sparkle.
                vec2 deck=vRupture.xz+vec2(.45,.11)*vPhase;
                float scale=max(length(dFdx(deck)),length(dFdy(deck)));
                float detail=1.-smoothstep(.015,.05,scale);
                vec2 rack=fract(deck*vec2(2.6,4.2));
                float grille=step(.24,fract(deck.x*28.))*step(.23,rack.y)*step(.12,rack.x);
                float behind=1.-step(.095,vRupture.y);
                vec3 rib=mix(vec3(.021,.028,.034),vec3(.11,.14,.17),step(.88,rack.y));
                diffuseColor.rgb+=behind*detail*rib*(1.-grille*.86);
                vec3 toLamp=vRupture-vec3(${LAMP.map(v => v.toFixed(2)).join(',')});
                float lampLevel=wreckLamp(wreckTime,vPhase);
                float bus=step(.82,rack.x)*step(.63,rack.y)*step(.4,fract(deck.x*24.));
                totalEmissiveRadiance+=behind*detail*(bus*lampLevel*vec3(.84,.14,.02)+rib*(1.-grille)*.22);
                float slats=mix(1.,.28+.72*step(.22,fract(vRupture.z*14.)),detail);
                totalEmissiveRadiance+=WRECK_AMBER*lampLevel*(vLens*slats*5.+diffuseColor.rgb*1.6*exp(-dot(toLamp,toLamp)*1.3));`);
    };
    material.customProgramCacheKey = () => 'graveyard-rupture-2';
    const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
    placements.forEach((p, i) => mesh.setMatrixAt(i, p.matrix));
    mesh.name = 'Mourning Line ruptured bulkheads';
    mesh.computeBoundingSphere();
    return mesh;
}

function createCoolantVents(placements) {
    const perVent = 9, vents = placements.filter(p => p.vent), count = vents.length * perVent;
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex([0,1,2,0,2,3]);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0], 3));
    const origin = new Float32Array(count * 4), direction = new Float32Array(count * 3), seed = new Float32Array(count * 2);
    const normal = new THREE.Vector3(), scale = new THREE.Vector3();
    vents.forEach(({matrix, phase}, v) => {
        normal.setFromMatrixColumn(matrix, 1).normalize();
        const radius = scale.setFromMatrixScale(matrix).x;
        for (let i = 0; i < perVent; i++) {
            const n = v * perVent + i;
            origin.set([matrix.elements[12], matrix.elements[13], matrix.elements[14], radius], n * 4);
            normal.toArray(direction, n * 3);
            seed.set([i / perVent + v * .137, phase], n * 2);
        }
    });
    geometry.setAttribute('origin', new THREE.InstancedBufferAttribute(origin, 4));
    geometry.setAttribute('direction', new THREE.InstancedBufferAttribute(direction, 3));
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 2));
    geometry.instanceCount = count;
    const material = createFlightEffectMaterial({uniforms:{wreckTime}, transparent:true, depthWrite:false,
        vertexShader:`attribute vec4 origin;attribute vec3 direction;attribute vec2 seed;uniform float wreckTime;
        varying vec2 puff;varying float alpha;varying float warm;varying float turn;${WRECK_LAMP_GLSL}
        void main(){
            float age=fract(wreckTime*.055+seed.x),r=origin.w;turn=seed.x*17.;puff=position.xy;
            vec3 sway=vec3(sin(turn+age*2.1),cos(turn*1.7+age*1.6),sin(turn*2.3-age*1.9));
            vec3 centre=origin.xyz+direction*r*(.3+5.2*age*(1.35-.35*age))+sway*r*age*1.25;
            vec4 view=modelViewMatrix*vec4(centre,1.);float depth=-view.z;
            alpha=smoothstep(0.,.16,age)*(1.-smoothstep(.3,1.,age))*(1.-smoothstep(3200.,5200.,depth))*smoothstep(12.,70.,depth);
            warm=wreckLamp(wreckTime,seed.y)*exp(-age*4.);
            view.xy+=position.xy*r*(.42+1.75*age);
            gl_Position=alpha>.002?projectionMatrix*view:vec4(2.,2.,2.,1.);
        }`,
        fragmentShader:`precision highp float;varying vec2 puff;varying float alpha;varying float warm;varying float turn;
        const vec3 WRECK_TINT=vec3(1.,.36,.055);
        void main(){
            float r=length(puff);if(r>1.)discard;
            float wisp=.5+.25*sin(puff.x*4.1+turn+puff.y*2.3)+.25*sin(puff.y*5.3-turn*1.4+puff.x*1.9);
            float shape=(1.-r)*(1.-r)*(.55+.6*wisp);
            gl_FragColor=vec4(mix(vec3(.22,.28,.33),vec3(.4,.47,.52),wisp)+WRECK_TINT*warm*.5,shape*alpha*.5);
        }`});
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Mourning Line coolant vents';
    mesh.frustumCulled = false; // Two triangles a puff, culled in the vertex shader.
    return mesh;
}

export function createWreckDressing(center, wrecks) {
    const group = new THREE.Group(), placements = wreckDressingPlacements(wrecks);
    group.name = 'Mourning Line wreck dressing';
    group.position.fromArray(center);
    group.add(createRuptures(placements), createCoolantVents(placements));
    for (const mesh of group.children) mesh.raycast = () => {};
    return group;
}
